export interface Review {
  id: number;
  reservation_id: number;
  rating: number;
  comment: string | null;
  hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewResponse {
  data: Review;
}

export interface CreateReviewPayload {
  reservation_id: number;
  rating: number;
  comment?: string;
}

export interface AdminReview extends Review {
  reservation: {
    id: number;
    status: string;
    check_in: string;
    check_out: string;
    total_price: number;
  } | null;
  guest: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  room_type: { id: string; name: string } | null;
}

export interface AdminReviewFilters {
  page?: number;
  limit?: number;
  rating?: number;
  room_type_id?: string;
  hidden?: boolean;
  start_date?: string;
  end_date?: string;
}

export interface ReviewDistribution {
  "1": number;
  "2": number;
  "3": number;
  "4": number;
  "5": number;
}

export interface AdminReviewResponse {
  data: AdminReview[];
  meta: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    filters: Record<string, unknown>;
    summary: {
      count: number;
      average_rating: number;
      distribution: ReviewDistribution;
    };
  };
}
