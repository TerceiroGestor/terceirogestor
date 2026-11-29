export type ApiEixo = {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type EixoInput = {
  name: string;
  description?: string | null;
  isActive?: boolean;
};

export type EixosListResponse = {
  data: ApiEixo[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};
