
export type UserRole = 'Admin' | 'Staff' | 'Division CC' | 'Divisional Head' | 'HOD';

export interface WorkingHistoryItem {
  id?: string;
  name: string;
  place: string;
}

export interface Inventory {
  pcLaptop: boolean;
  lgnAccount: boolean;
  printer: string;
  router: boolean;
  ups: boolean;
}

export interface User {
  id: string; // Firebase Auth UID
  name: string;
  email: string;
  role: UserRole;
  joinedDate: string; // ISO string
  avatar: string;
  nic: string;
  designation: string;
  dob: string; // ISO string
  mobile: string;
  appointmentDate: string; // ISO string
  workingHistory: WorkingHistoryItem[];
  inventory: Inventory;
  division: string;
  divisionRemarks?: string;
  // New fields - assuming they are strings for flexibility
  basicSalary?: string;
  salaryCode?: string;
}

export interface LeaveRequest {
  id: string;
  userId: string;
  leaveType: 'Annual' | 'Sick' | 'Unpaid' | 'Maternity' | 'Casual';
  startDate: string; // ISO string
  endDate: string; // ISO string
  reason: string;
  status: 'Pending' | 'Recommended' | 'Approved' | 'Denied';
  actingOfficerId: string;
  recommenderId: string;
  approverId: string;
  createdAt: string; // ISO string
  // Denormalized data for easier display
  userName?: string;
  userDesignation?: string;
  userDivision?: string;
  userAvatar?: string;
}

export interface Division {
  id: string;
  name: string;
  description: string;
  createdAt: string; // ISO string
}
