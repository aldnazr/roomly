export interface ReportFilters {
  start_date: string;
  end_date: string;
  room_type_id?: string;
}

export interface ReportRange {
  start_date: string;
  end_date: string;
  days: number;
}

export interface OccupancyDaily {
  date: string;
  total_rooms: number;
  occupied_rooms: number;
  occupancy_rate: number;
}

export interface OccupancyByRoomType {
  room_type: { id: string; name: string };
  total_rooms: number;
  room_nights_available: number;
  room_nights_occupied: number;
  occupancy_rate: number;
}

export interface OccupancySummary {
  total_rooms: number;
  room_nights_available: number;
  room_nights_occupied: number;
  occupancy_rate: number;
}

export interface OccupancyReport {
  range: ReportRange;
  summary: OccupancySummary;
  daily: OccupancyDaily[];
  by_room_type: OccupancyByRoomType[];
}

export interface OccupancyReportResponse {
  data: OccupancyReport;
}

export interface RevenueDaily {
  date: string;
  gross_revenue: number;
  refunds_total: number;
  net_revenue: number;
  paid_payment_count: number;
  refund_count: number;
}

export interface RevenueSummary {
  gross_revenue: number;
  refunds_total: number;
  net_revenue: number;
  paid_payment_count: number;
  refund_count: number;
}

export interface RevenueByRoomType {
  room_type: { id: string; name: string };
  gross_revenue: number;
  refunds_total: number;
  net_revenue: number;
}

export interface RevenueByPaymentMethod {
  method: string;
  gross_revenue: number;
  payment_count: number;
}

export interface RevenueReport {
  range: ReportRange;
  currency: "IDR";
  summary: RevenueSummary;
  daily: RevenueDaily[];
  by_room_type: RevenueByRoomType[];
  by_payment_method: RevenueByPaymentMethod[];
}

export interface RevenueReportResponse {
  data: RevenueReport;
}
