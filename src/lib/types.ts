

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
  division?: string; // To identify user's division
}

export interface LeaveRequest {
  id: string;
  userId: string;
  user: {
    name: string;
    designation: string;
    division: string;
  };
  leaveType: 'Annual' | 'Sick' | 'Unpaid' | 'Maternity' | 'Casual';
  startDate: string; // ISO string
  endDate: string; // ISO string
  reason: string;
  status: 'Pending' | 'Recommended' | 'Approved' | 'Denied';
  actingOfficer: {
    id: string;
    name: string;
  };
  recommender: {
    id: string;
    name: string;
    status: 'Pending' | 'Recommended' | 'Denied';
    comment?: string;
  };
  approver: {
    id: string;
    name: string;
    status: 'Pending' | 'Approved' | 'Denied';
    comment?: string;
  };
  createdAt: string; // ISO string
}
