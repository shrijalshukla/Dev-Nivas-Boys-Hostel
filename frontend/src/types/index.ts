export type UserRole = 'ADMIN' | 'STUDENT' | 'GUARDIAN';

export interface User {
  id: number;
  username?: string;
  role: UserRole;
  studentId?: number | null;
  name?: string;
  studentName?: string;
  personalCode?: string;
  campusName?: string;
  roomNumber?: string;
  bedNumber?: string;
  studentDetails?: Student;
}

export interface Student {
  id: number;
  photo_url?: string;
  name: string;
  father_name: string;
  student_mobile: string;
  father_mobile: string;
  dob: string;
  entry_date: string;
  status: 'ACTIVE' | 'INACTIVE';
  email?: string;
  aadhaar?: string;
  monthly_rent: number;
  security_deposit: number;
  initial_payment: number;
  personal_code: string;
  notes?: string;
  campus_name?: string;
  floor_name?: string;
  room_number?: string;
  bed_number?: string;
  campus_id?: number;
  floor_id?: number;
  room_id?: number;
  bed_id?: number;
  total_charged?: number;
  total_paid?: number;
  pending_rent?: number;
  pending_fines?: number;
}

export interface FinancialSummary {
  totalRentCharged: number;
  totalRentPaid: number;
  pendingRent: number;
  securityDepositTotal: number;
  securityDepositPaid: number;
  securityDepositPending: number;
  totalFines: number;
  paidFines: number;
  pendingFines: number;
  totalOutstanding: number;
}

export interface RoomHistory {
  id: number;
  student_id: number;
  campus_name: string;
  floor_name: string;
  room_number: string;
  bed_number: string;
  start_date: string;
  end_date?: string | null;
  reason?: string;
}

export interface Bed {
  id: number;
  room_id: number;
  bed_number: string;
  is_occupied: number;
  occupied_by_student_id?: number | null;
  student_name?: string;
  student_mobile?: string;
}

export interface Room {
  id: number;
  campus_id: number;
  floor_id: number;
  room_number: string;
  room_type: string;
  capacity: number;
  rent_amount: number;
  status: 'EMPTY' | 'PARTIALLY OCCUPIED' | 'FULL';
  occupied_beds: number;
  available_beds: number;
  beds?: Bed[];
}

export interface Floor {
  id: number;
  campus_id: number;
  name: string;
  floor_level: number;
  rooms: Room[];
}

export interface Campus {
  id: number;
  name: string;
  code: string;
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  floors: Floor[];
}

export interface Payment {
  id: number;
  student_id: number;
  receipt_number: string;
  month_year: string;
  amount: number;
  payment_date: string;
  payment_mode: 'Cash' | 'UPI' | 'Bank Transfer' | 'Other';
  reference_number?: string;
  remarks?: string;
  created_by?: string;
  created_at?: string;
  student_name?: string;
  personal_code?: string;
}

export interface Receipt {
  id: number;
  receipt_number: string;
  student_id: number;
  payment_id?: number;
  deposit_id?: number;
  receipt_type: 'RENT' | 'SECURITY_DEPOSIT';
  amount: number;
  date: string;
  payment_mode: string;
  transaction_id?: string;
  details_json?: string;
  student_name?: string;
  father_name?: string;
  student_mobile?: string;
  personal_code?: string;
  campus_name?: string;
  room_number?: string;
  bed_number?: string;
}

export interface Fine {
  id: number;
  student_id: number;
  reason: string;
  fine_type: string;
  amount: number;
  date: string;
  due_date: string;
  status: 'UNPAID' | 'PAID' | 'WAIVED';
  notes?: string;
  student_name?: string;
  personal_code?: string;
  room_number?: string;
}

export interface Expense {
  id: number;
  date: string;
  category: string;
  description: string;
  amount: number;
  payment_mode: string;
  vendor?: string;
  notes?: string;
  campus_id?: number | null;
  campus_name?: string | null;
  expense_type?: 'RECURRING' | 'ONE_TIME' | 'OPERATING';
  item_name?: string | null;
  quantity?: number | null;
  unit?: string | null;
  unit_price?: number | null;
}

export interface Employee {
  id: number;
  name: string;
  mobile: string;
  role: string;
  salary?: number; // Only for Admin
  joining_date?: string;
  status: 'ACTIVE' | 'INACTIVE';
  address?: string;
  notes?: string;
}

export interface Notice {
  id: number;
  title: string;
  description: string;
  priority: 'Normal' | 'Important' | 'Urgent';
  date: string;
  is_published: number;
}

export interface PollOption {
  id: number;
  poll_id: number;
  option_text: string;
  votes: number;
  percentage: number;
}

export interface Poll {
  id: number;
  question: string;
  is_published: number;
  totalVotes: number;
  options: PollOption[];
  hasVoted?: boolean;
  userVotedOptionId?: number | null;
}

export interface ComplaintReply {
  id: number;
  complaint_id: number;
  sender_role: 'ADMIN' | 'STUDENT';
  message: string;
  created_at: string;
}

export interface Complaint {
  id: number;
  student_id: number;
  category: string;
  subject: string;
  description: string;
  status: 'SUBMITTED' | 'IN REVIEW' | 'IN PROGRESS' | 'RESOLVED' | 'REJECTED';
  admin_note?: string;
  created_at: string;
  updated_at: string;
  student_name?: string;
  personal_code?: string;
  room_number?: string;
  campus_name?: string;
  replies?: ComplaintReply[];
}

export interface NotificationItem {
  id: number;
  student_id: number;
  title: string;
  message: string;
  is_read: number;
  type: string;
  created_at: string;
}

export interface HostelSettings {
  hostel_name: string;
  address: string;
  mobile: string;
  email: string;
  default_rent: string;
  user_common_password: string;
  logo_url: string;
}
