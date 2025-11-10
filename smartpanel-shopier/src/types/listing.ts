export type Listing = {
  id: string;
  title: string;
  description: string;
  price: number;
  location: string;
  fsbo: boolean;
  sourceUrl?: string | null;
  importedVia?: "manual" | "sidepanel" | "api";
  createdAt: string;
};

