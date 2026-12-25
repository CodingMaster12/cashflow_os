import json
import logging
import re
import time
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from starlette.exceptions import HTTPException

from app.api import book, businesses, records, team
from app.core.config import settings
from app.core.db import engine
from app.core.errors import DATABASE, STATES, Problem

MAX_BODY = 64 * 1024
MAX_IMPORT = 4 * 1024 * 1024  # Vercel itself stops at 4.5 MB.
log = logging.getLogger("cashflow")


class JsonLines(logging.Formatter):
    """One JSON object per line. Never bodies, tokens, emails or amounts."""
    def format(self, r: logging.LogRecord) -> str:
        extra = {k: getattr(r, k) for k in ("request_id", "method", "route", "status", "ms", "error") if hasattr(r, k)}
        return json.dumps({"level": r.levelname.lower(), "msg": r.getMessage(), **extra})


handler = logging.StreamHandler()
handler.setFormatter(JsonLines())
log.handlers, log.propagate = [handler], False
log.setLevel(logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    engine()  # Refuse to start on an unsafe database role.
    yield


app = FastAPI(title="CashFlow OS API", version="0.1.0", lifespan=lifespan, openapi_url=None)  # Only our own site calls this, so no public docs page.
app.include_router(businesses.router)
app.include_router(team.router)
app.include_router(book.router)
app.include_router(records.router)


def problem(request: Request, status: int, code: str, message: str, fields: dict[str, str] | None = None) -> JSONResponse:
    body: dict[str, object] = {"code": code, "message": message, "request_id": getattr(request.state, "id", "")}
    if fields:
        body["fields"] = fields
    return JSONResponse({"error": body}, status)


@app.middleware("http")
async def around(request: Request, call_next: Callable[[Request], Awaitable[Response]]) -> Response:
    given = request.headers.get("x-request-id", "")
    request.state.id = given if re.fullmatch(r"[\w-]{8,64}", given) else uuid4().hex
    began = time.perf_counter()
    length = request.headers.get("content-length", "")
    most = MAX_IMPORT if re.search(r"/imports(/preview)?$", request.url.path) else MAX_BODY
    if "transfer-encoding" in request.headers or (length and (not length.isdigit() or int(length) > most)):
        response: Response = problem(request, 413, "too_large", "That request is too large.")
    else:
        try:
            response = await call_next(request)
        except Exception as e:  # noqa: BLE001
            log.error("unhandled", extra={"request_id": request.state.id, "error": type(e).__name__})
            response = problem(request, 500, "server_error", "Something went wrong on our side. Nothing was saved.")
    route = request.scope.get("route")
    log.info("request", extra={"request_id": request.state.id, "method": request.method, "route": getattr(route, "path", "unmatched"),
                               "status": response.status_code, "ms": round((time.perf_counter() - began) * 1000)})
    response.headers["x-request-id"] = request.state.id
    response.headers["cache-control"] = "no-store"
    response.headers["x-content-type-options"] = "nosniff"
    return response


@app.exception_handler(Problem)
async def on_problem(request: Request, e: Problem) -> JSONResponse:
    return problem(request, e.status, e.code, e.message)


@app.exception_handler(HTTPException)
async def on_http(request: Request, e: HTTPException) -> JSONResponse:
    return problem(request, e.status_code, "http_error", str(e.detail))


@app.exception_handler(RequestValidationError)
async def on_invalid(request: Request, e: RequestValidationError) -> JSONResponse:
    fields = {".".join(str(p) for p in x["loc"][1:]): x["msg"].removeprefix("Value error, ") for x in e.errors()}
    return problem(request, 422, "invalid", "Check the highlighted fields.", fields)


@app.exception_handler(DBAPIError)
async def on_database(request: Request, e: DBAPIError) -> JSONResponse:
    state = getattr(e.orig, "sqlstate", None)
    if state == "P0001":
        broken = DATABASE.get(str(e.orig).splitlines()[0])
        if broken:
            return problem(request, broken.status, broken.code, broken.message)
    if state in STATES:
        rule = STATES[state]
        return problem(request, rule.status, rule.code, rule.message)
    log.error("database", extra={"request_id": request.state.id, "error": state or type(e.orig).__name__})
    return problem(request, 500, "server_error", "Something went wrong on our side. Nothing was saved.")


@app.get("/", include_in_schema=False)
def front_door() -> RedirectResponse:
    """The API has no pages, so someone who opens its address goes to the site."""
    return RedirectResponse(settings().site_url)


@app.get("/health")
def health() -> dict[str, str]:
    with engine().connect() as c:
        c.execute(text("select 1"))
    return {"status": "ok"}
