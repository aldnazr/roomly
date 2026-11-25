export type RoomTypeRoomCountRow = {
  room_type_id: string;
  room_type_name: string;
  total_rooms: number;
};

export type OccupiedNightRow = {
  date: string;
  room_type_id: string;
  occupied_rooms: number;
};

export type PaidRevenueRow = {
  date: string;
  room_type_id: string;
  room_type_name: string | null;
  method: string;
  amount: number;
  payment_count: number;
};

export type RefundRevenueRow = {
  date: string;
  room_type_id: string;
  room_type_name: string | null;
  amount: number;
  refund_count: number;
};

export interface ReportRepository {
  listRoomTypeCounts(roomTypeId?: string): Promise<RoomTypeRoomCountRow[]>;
  listOccupiedNights(
    startDate: string,
    endDate: string,
    roomTypeId?: string,
  ): Promise<OccupiedNightRow[]>;
  listPaidRevenue(
    startDate: string,
    endDate: string,
    roomTypeId?: string,
  ): Promise<PaidRevenueRow[]>;
  listRefundRevenue(
    startDate: string,
    endDate: string,
    roomTypeId?: string,
  ): Promise<RefundRevenueRow[]>;
}
