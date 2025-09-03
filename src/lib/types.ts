export interface User {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Manager' | 'Employee';
  joinedDate: string;
  avatar: string;
}

export interface LeaveRequest {
  id: string;
  user: Pick<User, 'name' | 'avatar'>;
  leaveType: 'Annual' | 'Sick' | 'Unpaid' | 'Maternity';
  startDate: Date;
  endDate: Date;
  reason: string;
  status: 'Pending' | 'Approved' | 'Denied';
}
