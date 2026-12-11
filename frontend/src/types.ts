export interface BankInfo {
  accountName: string;
  accountNumber: string;
  bankName: string;
}

export interface ProofImage {
  name: string;
  dataUrl: string;
}

export type LocationPrecision = 'verified' | 'estimated' | 'unverified';

export type LoadStatus = 'loading' | 'ready' | 'error';

export interface CaseItem {
  id: string;
  fullName: string;
  title: string;
  birthYear: string;
  address: string;
  region: string;
  category: string;
  story: string;
  lat: number | null;
  lng: number | null;
  locationPrecision?: LocationPrecision;
  source: string;
  section: string;
  articleUrl: string;
  imageUrl: string;
  supportStatus: 'needed' | 'supported';
  publishedAt: string;
  bankInfo: BankInfo;
  supportedBy?: string;
  supportedAt?: string;
  distanceKm?: number | null;
}

export interface CampaignItem {
  id: string;
  title: string;
  organizer: string;
  region: string;
  category: string;
  raised: number;
  goal: number;
  supporters: number;
  articleUrl: string;
  description: string;
  imageUrl: string;
}

export interface ContributorStat {
  name: string;
  count: number;
  unit: string;
  color: string;
}

export interface StatsData {
  todayPeopleHelped: number;
  todayHouseholdsHelped: number;
  todayVisitors: number;
  todayTransfers: number;
  weeklyTotalHelped: number;
  weeklyTrend: number[];
  weeklyContributors: ContributorStat[];
  totalCases: number;
  supportedCases: number;
  neededCases: number;
  bySource?: Record<string, number>;
  byRegion?: Record<string, number>;
}

export interface ModerationUpload {
  id: string;
  fullName: string;
  birthYear: string;
  address: string;
  region: string;
  category: string;
  story: string;
  articleUrl: string;
  imageUrl?: string;
  submitterName: string;
  submitterPhone: string;
  submitterEmail?: string;
  images: ProofImage[];
  lat?: number | null;
  lng?: number | null;
  locationPrecision?: LocationPrecision;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ModerationSupportReport {
  id: string;
  caseId: string;
  caseName: string;
  caseAddress: string;
  helperName: string;
  helperPhone: string;
  proofFiles: string[];
  proofImages?: ProofImage[];
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface ModerationData {
  uploads: ModerationUpload[];
  supportReports: ModerationSupportReport[];
}

export interface FilterState {
  search: string;
  category: string;
  region: string;
  timeframe: string;
}

export interface RouteStep {
  instruction: string;
  distanceLabel: string;
  distanceM: number;
}

export interface RouteData {
  distanceKm: number;
  durationMin: number;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
  steps: RouteStep[];
}

export type ActivePage = 'map' | 'upload' | 'campaigns' | 'stats' | 'about';
