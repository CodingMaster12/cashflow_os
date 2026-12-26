// What the research found on 26 December 2026. Prices, counts and complaints come from the linked pages,
// read through search summaries. Scores are judgements made from them. Anything marked sample is invented.
export const STAGES = [
  ["research", "Research", "Reads prices, reviews, rules and complaints in three fields, and keeps the link to each one."],
  ["identify", "Identify", "Pairs a business that already sells with a group it serves badly, and names one small difference."],
  ["evaluate", "Evaluate", "Scores each opening five ways. You set what matters most and the order changes as you do."],
  ["strategize", "Strategize", "Writes the first version’s features, the price, the buyer and how the first hundred find it."],
  ["build", "Build", "Starts from parts that already work, adds what is new, tests it and shows you before it goes live."],
  ["optimize", "Optimize", "Watches for errors and drop-offs, proposes fixes and waits for your yes on anything that matters."],
];
export const FIELDS = { fin: ["Fintech", "#ffc35a"], edu: ["Education", "#c7b9e8"], act: ["Physical activity", "#7cc4d6"] };
export const CRITERIA = [
  ["profit", "Profit", 20, "What is left after costs at the likely price"],
  ["demand", "Demand", 25, "How many people have the problem, and how often"],
  ["room", "Room", 20, "How badly today’s products serve this group"],
  ["ease", "Ease", 15, "How small and safe the first version is"],
  ["paying", "Paying", 20, "Whether this group already pays for software"],
];
// x,y,r: where the island sits on the chart.
export const IDEAS = [
  { id: "A", f: "fin", name: "Club treasurer’s handover", who: "Parent groups and booster clubs that change treasurer every year", today: "MoneyMinder and BeeKeeper, about $299 a year each", diff: "Built around the handover: a second person checks the bank statement monthly, and the next treasurer gets a finished book in June.", s: { profit: 6, demand: 7, room: 5, ease: 8, paying: 8 }, x: .235, y: .37, r: .235,
    why: { profit: "Low running cost, but clubs are small and want a low yearly price.", demand: "More than 22,000 PTA units, plus an estimated 60,000 other parent groups.", room: "BeeKeeper already has approvals. We found nobody selling the handover itself.", ease: "Accounts, roles, bank file import, undo and a change history already work in our current build.", paying: "Clubs pay $299 a year for this kind of tool now." },
    wrong: ["BeeKeeper already offers approvals, so “two people sign” alone will not win.", "Clubs probably buy once a year, near the start of school. A launch in spring could look like failure.", "We found single cases of theft, not a count of how often it happens."],
    test: "Ask 10 club treasurers how the last handover went. Carry on only if 4 say they would pay $149." },
  { id: "E", f: "edu", name: "School funding receipt check", who: "Families claiming back costs from state education accounts", today: "The state’s own payment portal, plus a shoebox of receipts", diff: "Checks each receipt before it is sent, so it is not held for manual review.", s: { profit: 6, demand: 8, room: 5, ease: 6, paying: 6 }, x: .54, y: .27, r: .2,
    why: { profit: "Reading receipts costs a little per page.", demand: "Families in Arkansas described long waits for repayment in June 2026.", room: "Portals flag bad receipts after sending. Few tools check them before.", ease: "Rules differ by state and change.", paying: "Families feel the wait, but have not been asked to pay for this." },
    wrong: ["Arkansas said in October that repayments now take almost half the time they did in June. The pain may be fading.", "One rule change by a state could end the product."],
    test: "Collect 20 rejected claims from parent groups and see whether a check would have caught them." },
  { id: "G", f: "act", name: "Solo swim teacher’s desk", who: "Independent swim teachers with under 60 pupils", today: "Jackrabbit from $49 a month, or SwimKit at $999 a year", diff: "One teacher, one pool, weather and make-up lessons handled by text.", s: { profit: 5, demand: 6, room: 6, ease: 7, paying: 6 }, x: .79, y: .4, r: .195,
    why: { profit: "Text messages cost money in every country.", demand: "Steady, seasonal, hard to count.", room: "Today’s tools are built and priced for swim schools.", ease: "Bookings, reminders and card payments, nothing unusual.", paying: "They pay for general booking apps." },
    wrong: ["A free booking app may be good enough.", "We found no source that speaks for solo teachers directly."], test: "Offer five local teachers a free month and watch who still uses it in week three." },
  { id: "C", f: "fin", name: "Tiny condo board books", who: "Self-run condo and home associations under 25 units", today: "Easy HOA at $49 a month, PayHOA, or a spreadsheet", diff: "A flat price for the smallest boards, with no fee on bank transfers.", s: { profit: 6, demand: 6, room: 4, ease: 6, paying: 7 }, x: .15, y: .72, r: .18,
    why: { profit: "Pays monthly and rarely leaves.", demand: "Many small boards, slow to change.", room: "Good flat-fee tools already exist.", ease: "Owner accounts and dues need care.", paying: "$49 a month is normal here." },
    wrong: ["Reviewers mostly call the current tools good value.", "Holding dues means payment rules in each place."], test: "Find 10 boards still on spreadsheets and ask what stopped them from switching." },
  { id: "D", f: "edu", name: "Classroom aide goal log", who: "Special education teachers and the aides who record progress", today: "AbleSpace has a free tier; districts buy larger systems", diff: "A two-tap log for aides that works offline and fills in the teacher’s report.", s: { profit: 6, demand: 8, room: 4, ease: 4, paying: 5 }, x: .415, y: .62, r: .19,
    why: { profit: "Districts pay well, slowly.", demand: "In one Iowa study more than 1 in 5 teachers worked over 15 extra hours a week.", room: "A free product already covers much of this.", ease: "Student records carry strict privacy law.", paying: "Teachers have little of their own money for tools." },
    wrong: ["Student privacy law makes a cheap, hands-off launch unsafe.", "Selling to districts takes months."], test: "Do not build until a school has agreed to the privacy terms." },
  { id: "B", f: "fin", name: "Market stall tax book", who: "Makers who sell at fairs in several states", today: "Rate calculators and general tax software", diff: "One page per fair: the rate, what was sold, and what is owed to whom.", s: { profit: 5, demand: 6, room: 6, ease: 5, paying: 5 }, x: .63, y: .72, r: .18,
    why: { profit: "Rate data may cost money.", demand: "Selling at a fair can mean registering in that state.", room: "Calculators exist. A book per event does not appear to.", ease: "Every state has its own forms.", paying: "Sellers earn little and watch costs." },
    wrong: ["A wrong tax rate harms the customer.", "We found no maker complaining about price."], test: "Check the rates for one state by hand and offer it to 10 sellers there." },
  { id: "H", f: "act", name: "One-league referee desk", who: "A single youth league with 20 to 60 referees", today: "Assignr from $240 a year; ArbiterSports by quote", diff: "One league, one price, referees paid the same week.", s: { profit: 5, demand: 6, room: 3, ease: 5, paying: 6 }, x: .885, y: .73, r: .165,
    why: { profit: "Paying people adds cost and checks.", demand: "Every league needs it.", room: "Several cheap tools already aim at small leagues.", ease: "Paying referees brings tax forms.", paying: "Leagues budget for it." },
    wrong: ["Cheap rivals are already here."], test: "Only worth it with a league as partner." },
  { id: "I", f: "act", name: "Volunteer pickleball mornings", who: "Free clubs that run open play in public parks", today: "CourtReserve at about $50 a month, or a group chat", diff: "A sign-up sheet and fair rotation for people with no budget.", s: { profit: 4, demand: 7, room: 3, ease: 6, paying: 4 }, x: .34, y: .87, r: .15,
    why: { profit: "Volunteers pay little.", demand: "24.3 million players in 2025.", room: "Crowded, with free options.", ease: "A small app.", paying: "Most play is free." },
    wrong: ["Growth slowed to 1.3% in the first half of 2026."], test: "Better as a free tool that brings people to something else." },
  { id: "F", f: "edu", name: "Homeschool co-op desk", who: "Parent-run teaching groups", today: "Homeschool-Life at $9.50 a family a year; HomeschoolGo at $199 a year", diff: "Fair sharing of volunteer hours.", s: { profit: 4, demand: 5, room: 3, ease: 6, paying: 4 }, x: .74, y: .89, r: .14,
    why: { profit: "Prices are already very low.", demand: "Real, but well served.", room: "At least three products fit.", ease: "Straightforward.", paying: "Used to paying almost nothing." },
    wrong: ["Incumbents are cheap and good enough."], test: "Drop it." },
];
// kind: price, complaint, demand, rule, rival, against. trust: 3 first-hand, 2 review site or press, 1 blog or seller.
export const FINDINGS = [
  { i: "A", k: "price", t: "MoneyMinder charges a flat $299 a year with no set-up or per-user fee.", s: "moneyminder.com", u: "https://moneyminder.com/?p=15", q: 3 },
  { i: "A", k: "rival", t: "BeeKeeper, at $299.40 a year, already offers board approvals.", s: "business-software.com", u: "https://www.business-software.com/blog/pta-accounting-software/", q: 1 },
  { i: "A", k: "complaint", t: "A reviewer says what matters is handing the program down to a new treasurer every year.", s: "Capterra reviews", u: "https://www.capterra.com/p/147716/MoneyMinder/reviews", q: 2 },
  { i: "A", k: "complaint", t: "Another says the club ended the year with far less money than the software showed.", s: "Capterra reviews", u: "https://www.capterra.com/p/147716/MoneyMinder/reviews", q: 2 },
  { i: "A", k: "demand", t: "National PTA counts more than 22,000 units. There is no official count of other parent groups.", s: "pta.org", u: "https://www.pta.org/home/About-National-Parent-Teacher-Association/join/presence-of-pta", q: 3 },
  { i: "A", k: "rule", t: "State investigators found a club’s lack of two required signatures to be a weakness.", s: "Tennessee Comptroller, 2025", u: "https://www.comptroller.tn.gov/content/dam/cot/ia/advanced-search/2025/school-support-organization/OakRidgeHighSchoolNavyJROTCBoosterClubReport.pdf", q: 3 },
  { i: "A", k: "demand", t: "A former dance team treasurer misused at least $7,267 of club money.", s: "Tennessee Comptroller, 2017", u: "https://comptroller.tn.gov/content/dam/cot/ia/advanced-search/2017/school-support-organization/arlingtonmiddleschooldanceteamboosterclub.pdf", q: 3 },
  { i: "E", k: "complaint", t: "Arkansas families spoke out about delayed repayments in June 2026.", s: "Camden News", u: "https://www.camdenarknews.com/news/2026/jun/22/families-speak-out-over-delayed-reimbursements/", q: 2 },
  { i: "E", k: "against", t: "By October the state said repayments took almost half the time they did in June.", s: "Arkansas Democrat-Gazette", u: "https://www.nwaonline.com/news/2026/oct/04/arkansas-touts-faster-payment-processing-for/", q: 2 },
  { i: "E", k: "rule", t: "Missing, non-itemized and duplicate receipts are sent for manual review.", s: "Arizona Christian Homeschools", u: "https://arizonachristianhomeschools.com/resources/how-long-does-classwallet-reimbursement-take", q: 1 },
  { i: "G", k: "price", t: "Jackrabbit Swim is listed at $49 a month for up to 100 students.", s: "Capterra", u: "https://capterra.com/p/172589/Jackrabbit-Swim/", q: 2 },
  { i: "G", k: "price", t: "SwimKit is listed at a flat $999 a year.", s: "Capterra", u: "https://www.capterra.com/p/10036971/SwimKit/", q: 2 },
  { i: "D", k: "demand", t: "Of about 190 Iowa special education teachers, more than 20% worked over 15 extra hours a week.", s: "Northwestern College, Iowa", u: "https://nwcommons.nwciowa.edu/cgi/viewcontent.cgi?article=1691&context=education_masters", q: 2 },
  { i: "D", k: "rival", t: "AbleSpace offers a free starting tier for goal tracking.", s: "ablespace.io", u: "https://ablespace.io/pricing/", q: 3 },
  { i: "C", k: "price", t: "Easy HOA lists a plan for 1 to 25 units at $49 a month.", s: "Capterra", u: "https://www.capterra.com/p/237509/Easy-HOA/pricing/", q: 2 },
  { i: "C", k: "complaint", t: "PayHOA reviewers mention card fees and price worries for small associations.", s: "GetApp reviews", u: "https://www.getapp.com/real-estate-property-software/a/payhoa/reviews/", q: 2 },
  { i: "B", k: "rule", t: "Selling in person at an event generally creates a tax duty in that state.", s: "Stripe guide", u: "https://stripe.com/us/resources/more/craft-fair-sales-tax", q: 2 },
  { i: "B", k: "rival", t: "A free toolkit offers a sales tax calculator for all US states, but no book per event.", s: "vendortools.app", u: "https://vendortools.app/", q: 3 },
  { i: "H", k: "price", t: "Assignr’s smallest plan is $240 a year. Direct deposit and tax forms cost extra.", s: "assignr.com", u: "https://www.assignr.com/pricing/", q: 3 },
  { i: "H", k: "complaint", t: "A rival’s review says Arbiter’s customers complain of bugs, complex screens and high cost.", s: "faircall.org", u: "https://www.faircall.org/blog-posts/choosing-the-right-assigning-software", q: 1 },
  { i: "I", k: "demand", t: "24.3 million Americans played pickleball in 2025, up 22.8% in a year.", s: "SFIA", u: "https://sfia.org/research/u-s-pickleball-participation/", q: 3 },
  { i: "I", k: "against", t: "Growth slowed to 1.3% in the first half of 2026.", s: "SFIA mid-year report", u: "https://sfia.org/?p=10831", q: 3 },
  { i: "F", k: "price", t: "Homeschool-Life charges $9.50 a family a year.", s: "homeschool-life.com", u: "https://www.homeschool-life.com/class-registration", q: 3 },
  { i: "F", k: "price", t: "HomeschoolGo’s first plan is listed at $199 a year.", s: "GetApp", u: "https://www.getapp.com/all-software/a/homeschoolgo/", q: 2 },
];
export const KINDS = { price: "Price", complaint: "Complaint", demand: "Demand", rule: "Rule", rival: "Rival", against: "Evidence against" };
export const FEATURES = [
  ["First version", [["Bank file import", "Drop in the bank’s CSV. Money in and out sorts itself.", 1], ["Second-person check", "Someone who cannot spend confirms the bank balance each month.", 0], ["The handover book", "One link in June: balances, open bills, logins to pass on, and what is due next.", 0], ["Who changed what", "Every edit is kept and can be undone.", 1]]],
  ["Later", [["Receipts by photo", "Snap a receipt and match it to a payment.", 0], ["Budget against actual", "One page the board can read in a meeting.", 1], ["Year-end pack", "The figures an accountant asks for.", 0]]],
  ["Not doing", [["Taking payments", "Holding club money brings licences and risk.", 0], ["Selling tickets or merchandise", "Others do this well.", 0]]],
];
export const CHANNELS = [
  ["Free handover checklist", "A page people search for in May and June. The product is the easy way to finish it.", "$0", 5],
  ["District handbooks", "Many districts publish club rules and tool lists. Ask to be on them.", "$0", 4],
  ["The person who leaves", "Each handover invites the next treasurer. One club becomes a yearly renewal.", "$0", 4],
  ["Search ads in August", "Only after 10 clubs have paid, and only with your yes.", "from $100", 2],
];
export const PARTS = [
  ["Sign-in, email codes, password reset", "ready"], ["Teams, roles and invites", "ready"], ["Change history and undo", "ready"], ["Bank file import", "ready"], ["Each club sees only its own data", "ready"],
  ["Monthly second-person check", "done"], ["Handover book", "now"], ["Yearly subscription", "wait"], ["Sign-up and help pages", "wait"],
];
export const FIXES = [
  { id: "f1", t: "People stop at “connect your bank file”", w: "18 of 42 sign-ups left on this step. Most had a PDF, not a CSV.", d: "Add a two-line guide for the five most used banks.", size: "Small", risk: "Low" },
  { id: "f2", t: "The monthly check email lands in junk", w: "9 of 31 were never opened.", d: "Send from our own domain. Needs one setting from you.", size: "Small", risk: "Low" },
  { id: "f3", t: "Two clubs asked for a mid-year handover", w: "Treasurers sometimes leave in January.", d: "Let the handover start on any date.", size: "Medium", risk: "Medium" },
];
export const PLANS = [
  ["Lookout", "$0", "Read and compare", ["Every published opening and its sources", "Set your own scoring", "1 private search a month"], "Start free"],
  ["Keeper", "$19", "Search and plan", ["12 private searches a month", "Any field, not only the first three", "Full strategy and price model", "Weekly re-check of your openings"], "Choose Keeper"],
  ["Builder", "$79", "Build and run", ["Everything in Keeper", "One app built and looked after", "Tests, fixes and a weekly note", "Your code, in your own GitHub"], "Choose Builder"],
];
