export type SampleForecast = { rows: { closing: number }[] };
export function forecast(moves?: Record<string, number>): SampleForecast;
