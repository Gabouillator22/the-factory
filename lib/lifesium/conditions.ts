export type LifesiumConditions = {
  location: string;
  updatedAt: string;
  weather: {
    temperature: number | null;
    code: number | null;
    precipitationProbability: number | null;
    wind: number | null;
    uv: number | null;
    sunrise: string | null;
    sunset: string | null;
  };
  hourly: { time: string; temp: number | null; rain: number | null; uv: number | null }[];
  marine: { waveHeight: number | null; wavePeriod: number | null };
  air: { pm25: number | null };
  verdicts: { seaOk: boolean; rideOk: boolean; sunWindow: boolean };
  unavailable?: string[];
};
