export interface User {
  _id: string;
  name?: string;
  email: string;
  avatar?: string;
  role?: string;
  country?: string;
  state?: string;
  tribe?: string;
  village?: string;
  countryId?: string | null;
  stateRegionId?: string | null;
  tribeId?: string | null;
  villageId?: string | null;
  bio?: string;
  createdAt: string;
  updatedAt?: string;
}
