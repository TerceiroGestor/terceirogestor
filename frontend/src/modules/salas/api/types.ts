export type ApiSala = {
  id: string;
  tenantId: string;
  name: string;
  capacity: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SalaInput = {
  name: string;
  capacity?: number | null;
  isActive?: boolean;
};

export type SalasListResponse = {
  data: ApiSala[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
};

export type ApiSalaOccupancyItem = {
  id: string;
  title: string;
  scheduledDate: string;
  startTime: string;
  endTime: string | null;
  status: string;
  action: { id: string; title: string };
};

export type SalaOccupancyResponse = {
  data: ApiSalaOccupancyItem[];
};
