import React, { useEffect, useState } from 'react';
import './styles/theme.css';
import AuthView from './components/AuthView';
import EmployeeView from './components/EmployeeView';
import AdminView from './components/AdminView';
import RegularizationSection from './components/RegularizationSection';
import LeaveManagementSection from './components/LeaveManagementSection';
import CalendarSection from './components/CalendarSection';
import { login, updateProfile } from './api/authApi';
import * as attendanceApi from './api/attendanceApi';
import * as leaveApi from './api/leaveApi';
import * as employeeApi from './api/employeeApi';
import * as locationApi from './api/locationApi';
import * as shiftApi from './api/shiftApi';
import { localDateKey } from './utils/date';

const emptyAttendance = { checkIn: null, checkOut: null, workingHours: null, status: null };
const storedUser = () => {
  try {
    return JSON.parse(window.localStorage.getItem('attendance-user') || 'null');
  } catch (error) {
    window.localStorage.removeItem('attendance-user');
    return null;
  }
};

function App() {
  const [user, setUser] = useState(storedUser);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [attendance, setAttendance] = useState(emptyAttendance);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [locationPresence, setLocationPresence] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [deletedUsers, setDeletedUsers] = useState([]);
  const [organizationEmployees, setOrganizationEmployees] = useState([]);
  const [organizationUsers, setOrganizationUsers] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [selectedDate, setSelectedDate] = useState(localDateKey());
  const [attendanceRole, setAttendanceRole] = useState('employee');
  const [employeeReport, setEmployeeReport] = useState(null);
  const [employeeReportError, setEmployeeReportError] = useState('');
  const [regularizationNotifications, setRegularizationNotifications] = useState({ requesterUnread: 0, reviewPending: 0 });
  const [leaveNotifications, setLeaveNotifications] = useState({ requesterUnread: 0, reviewPending: 0 });
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');

  useEffect(() => {
    if (user) window.localStorage.setItem('attendance-user', JSON.stringify(user));
    else window.localStorage.removeItem('attendance-user');
  }, [user]);

  const loadEmployeeData = async (userId, token) => {
    const [status, history, presence] = await Promise.all([
      attendanceApi.getAttendanceStatus(token, userId),
      attendanceApi.getAttendanceHistory(token, userId),
      attendanceApi.getAdminLogs(token, localDateKey(), null, 'employee')
    ]);
    setAttendance(status);
    setAttendanceHistory(history);
    setLocationPresence(presence);
  };

  const fetchAdminLogs = async (date, token, locationId = selectedLocationId, role = attendanceRole) => {
    const requestedLocationId = user?.role === 'superadmin' && role === 'admin' ? '' : locationId;
    setAdminLogs(await attendanceApi.getAdminLogs(token, date, requestedLocationId, role));
  };

  const fetchEmployees = async (token, locationId = selectedLocationId) => {
    setEmployees(await employeeApi.getEmployees(token, locationId));
  };

  const fetchDeletedUsers = async (token) => setDeletedUsers(await employeeApi.getDeletedUsers(token));

  const fetchOrganizationEmployees = async (token) => {
    const data = await employeeApi.getEmployees(token);
    setOrganizationUsers(data);
    setOrganizationEmployees(data.filter((entry) => entry.role === 'employee'));
  };

  const fetchShifts = async (token) => setShifts(await shiftApi.getShifts(token));

  const fetchLocations = async (token) => {
    const data = await locationApi.getLocations(token);
    setLocations(data);

    if (selectedLocationId && data.some((location) => String(location.id) === String(selectedLocationId))) return;
    if (user && user.role === 'admin' && user.locationId) {
      setSelectedLocationId(String(user.locationId));
      return;
    }
    if (user && user.role === 'superadmin') {
      setSelectedLocationId('');
      return;
    }
    if (data.length > 0) {
      const defaultLocation = data.find((location) => location.name.toLowerCase() === 'main office') || data[0];
      setSelectedLocationId(String(defaultLocation.id));
    }
  };

  const fetchEmployeeReport = async (employeeId, token, startDate = reportStartDate, endDate = reportEndDate, role = 'employee') => {
    setEmployeeReport(null);
    setEmployeeReportError('');
    try {
      const fetchReport = role === 'admin' ? attendanceApi.getAdminReport : attendanceApi.getEmployeeReport;
      setEmployeeReport(await fetchReport(token, employeeId, startDate, endDate));
      return true;
    } catch (err) {
      setEmployeeReportError(err.message || 'Unable to load the attendance report.');
      return false;
    }
  };

  const loadAdminWorkspace = async (token, date = selectedDate, locationId = '', role = attendanceRole) => {
    await Promise.all([
      fetchAdminLogs(date, token, locationId, role),
      fetchEmployees(token, locationId),
      fetchDeletedUsers(token),
      fetchLocations(token)
    ]);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await login({ username, password });
      const sessionUser = { ...data.user, token: data.token };
      const defaultLocationId = sessionUser.role === 'admin' && sessionUser.locationId ? String(sessionUser.locationId) : '';
      setUser(sessionUser);
      setSelectedLocationId(defaultLocationId);
      if (data.user.role === 'employee') {
        await loadEmployeeData(data.user.id, data.token);
      } else {
        await loadAdminWorkspace(data.token, selectedDate, defaultLocationId);
        if (data.user.role === 'superadmin') await fetchOrganizationEmployees(data.token);
      }
    } catch (err) {
      setError(err.message || 'Cannot connect to server. Ensure backend is running.');
    }
  };

  const handleCheckIn = async () => {
    try {
      const data = await attendanceApi.checkIn(user.token);
      setAttendance(data.data);
      setAttendanceHistory(await attendanceApi.getAttendanceHistory(user.token, user.id));
    } catch (err) {
      setError(err.message || 'Check-in failed');
    }
  };

  const handleCheckOut = async () => {
    try {
      const data = await attendanceApi.checkOut(user.token);
      setAttendance(data.data);
      setAttendanceHistory(await attendanceApi.getAttendanceHistory(user.token, user.id));
    } catch (err) {
      setError(err.message || 'Check-out failed');
    }
  };

  const handleAddEmployee = async (employeeData) => {
    const data = await employeeApi.createEmployee(user.token, employeeData);
    await fetchEmployees(user.token);
    await fetchDeletedUsers(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleDeleteEmployee = async (employeeId) => {
    const data = await employeeApi.deleteEmployee(user.token, employeeId);
    await fetchEmployees(user.token);
    await fetchDeletedUsers(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleRestoreUser = async (userId) => {
    const data = await employeeApi.restoreUser(user.token, userId);
    await fetchEmployees(user.token);
    await fetchDeletedUsers(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleUpdateEmployee = async (employeeId, employeeData) => {
    const data = await employeeApi.updateEmployee(user.token, employeeId, employeeData);
    await fetchEmployees(user.token);
    return data;
  };

  const handleAddAdmin = async (adminData) => {
    const data = await employeeApi.createAdmin(user.token, adminData);
    await fetchEmployees(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleUpdateAdmin = async (adminId, adminData) => {
    const data = await employeeApi.updateAdmin(user.token, adminId, adminData);
    await fetchEmployees(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleUpdateProfile = async (profileData) => {
    const data = await updateProfile(user.token, profileData);
    setUser((currentUser) => ({ ...currentUser, ...data }));
    return data;
  };

  const handleAddLocation = async (locationData) => {
    const data = await locationApi.createLocation(user.token, locationData);
    await fetchLocations(user.token);
    return data;
  };

  const handleDeleteLocation = async (locationId, reassignToLocationId) => {
    const result = await locationApi.deleteLocation(user.token, locationId, reassignToLocationId);
    if (String(selectedLocationId) === String(locationId)) setSelectedLocationId('');
    await fetchLocations(user.token);
    return result;
  };

  const handleDeleteAdmin = async (adminId) => {
    const data = await employeeApi.deleteAdmin(user.token, adminId);
    await fetchEmployees(user.token);
    if (user.role === 'superadmin') await fetchOrganizationEmployees(user.token);
    return data;
  };

  const handleCreateShift = async (shiftData) => {
    const result = await shiftApi.createShift(user.token, shiftData);
    await fetchShifts(user.token);
    return result;
  };

  const handleDeleteShift = async (shiftId) => {
    const result = await shiftApi.deleteShift(user.token, shiftId);
    await Promise.all([fetchShifts(user.token), fetchOrganizationEmployees(user.token), fetchEmployees(user.token)]);
    return result;
  };

  const handleAssignUser = async (userId, assignment) => {
    const result = await shiftApi.assignUser(user.token, userId, assignment);
    await Promise.all([fetchOrganizationEmployees(user.token), fetchEmployees(user.token)]);
    return result;
  };

  useEffect(() => {
    if (user && ['admin', 'superadmin'].includes(user.role) && user.token) {
      loadAdminWorkspace(user.token, selectedDate, selectedLocationId, attendanceRole).catch((err) => setError(err.message));
      const refreshLogs = () => fetchAdminLogs(selectedDate, user.token, selectedLocationId, attendanceRole).catch((err) => setError(err.message));
      const timer = window.setInterval(refreshLogs, 60_000);
      fetchShifts(user.token).catch((err) => setError(err.message));
      if (user.role === 'superadmin') {
        fetchOrganizationEmployees(user.token).catch((err) => setError(err.message));
      }
      return () => window.clearInterval(timer);
    }
    return undefined;
  }, [selectedDate, user, selectedLocationId, attendanceRole]);

  useEffect(() => {
    if (!user?.token) {
      setRegularizationNotifications({ requesterUnread: 0, reviewPending: 0 });
      setLeaveNotifications({ requesterUnread: 0, reviewPending: 0 });
      return undefined;
    }
    let active = true;
    const refreshNotifications = async () => {
      try {
        const [regularizationCounts, leaveCounts] = await Promise.all([
          attendanceApi.getRegularizationNotifications(user.token),
          leaveApi.getLeaveNotifications(user.token)
        ]);
        if (active) {
          setRegularizationNotifications(regularizationCounts);
          setLeaveNotifications(leaveCounts);
        }
      } catch (error) {
        if (active) {
          setRegularizationNotifications({ requesterUnread: 0, reviewPending: 0 });
          setLeaveNotifications({ requesterUnread: 0, reviewPending: 0 });
        }
      }
    };
    refreshNotifications();
    const timer = window.setInterval(refreshNotifications, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id, user?.token]);

  useEffect(() => {
    if (!user || user.role !== 'employee' || !user.token) return undefined;
    const refreshAttendance = async () => {
      try {
        const [status, history, presence] = await Promise.all([
          attendanceApi.getAttendanceStatus(user.token, user.id),
          attendanceApi.getAttendanceHistory(user.token, user.id),
          attendanceApi.getAdminLogs(user.token, localDateKey(), null, 'employee')
        ]);
        setAttendance(status);
        setAttendanceHistory(history);
        setLocationPresence(presence);
      } catch (err) {
        setError(err.message || 'Unable to refresh attendance status.');
      }
    };
    refreshAttendance();
    const timer = window.setInterval(refreshAttendance, 60_000);
    return () => window.clearInterval(timer);
  }, [user]);

  const handleLogout = () => {
    setUser(null);
    setUsername('');
    setPassword('');
    setAttendance(emptyAttendance);
    setAttendanceHistory([]);
    setAdminLogs([]);
    setEmployees([]);
    setOrganizationEmployees([]);
    setOrganizationUsers([]);
    setShifts([]);
    setLocations([]);
    setSelectedLocationId('');
    setAttendanceRole('employee');
    setEmployeeReport(null);
    setEmployeeReportError('');
    setReportStartDate('');
    setReportEndDate('');
  };

  if (!user) {
    return (
      <AuthView
        username={username}
        password={password}
        setUsername={setUsername}
        setPassword={setPassword}
        error={error}
        handleLogin={handleLogin}
      />
    );
  }

  if (user.role === 'employee') {
    return (
      <EmployeeView
        user={user}
        attendance={attendance}
        attendanceHistory={attendanceHistory}
        locationPresence={locationPresence}
        regularizationNotifications={regularizationNotifications}
        leaveNotifications={leaveNotifications}
        calendarSection={<CalendarSection user={user} token={user.token} />}
        regularizationSection={<RegularizationSection user={user} token={user.token} regularizationNotifications={regularizationNotifications} />}
        leaveSection={<LeaveManagementSection user={user} token={user.token} leaveNotifications={leaveNotifications} />}
        handleUpdateProfile={handleUpdateProfile}
        handleCheckIn={handleCheckIn}
        handleCheckOut={handleCheckOut}
        handleLogout={handleLogout}
      />
    );
  }

  return (
    <AdminView
      user={user}
      regularizationNotifications={regularizationNotifications}
      leaveNotifications={leaveNotifications}
      calendarSection={<CalendarSection user={user} token={user.token} />}
      selectedDate={selectedDate}
      setSelectedDate={setSelectedDate}
      attendanceRole={attendanceRole}
      setAttendanceRole={setAttendanceRole}
      adminLogs={adminLogs}
      employees={employees}
      organizationEmployees={organizationEmployees}
      organizationUsers={organizationUsers}
      shifts={shifts}
      onCreateShift={handleCreateShift}
      onDeleteShift={handleDeleteShift}
      onAssignUser={handleAssignUser}
      locations={locations}
      selectedLocationId={selectedLocationId}
      setSelectedLocationId={setSelectedLocationId}
      employeeReport={employeeReport}
      employeeReportError={employeeReportError}
      fetchEmployeeReport={fetchEmployeeReport}
      reportStartDate={reportStartDate}
      setReportStartDate={setReportStartDate}
      reportEndDate={reportEndDate}
      setReportEndDate={setReportEndDate}
      handleAddEmployee={handleAddEmployee}
      handleDeleteEmployee={handleDeleteEmployee}
      handleRestoreUser={handleRestoreUser}
      handleUpdateEmployee={handleUpdateEmployee}
      deletedUsers={deletedUsers}
      handleAddAdmin={handleAddAdmin}
      handleUpdateAdmin={handleUpdateAdmin}
      handleUpdateProfile={handleUpdateProfile}
      handleAddLocation={handleAddLocation}
      handleDeleteLocation={handleDeleteLocation}
      handleDeleteAdmin={handleDeleteAdmin}
      refreshAdminLogs={fetchAdminLogs}
      regularizationSection={<RegularizationSection user={user} token={user.token} regularizationNotifications={regularizationNotifications} />}
      leaveSection={<LeaveManagementSection user={user} token={user.token} leaveNotifications={leaveNotifications} />}
      handleLogout={handleLogout}
      token={user.token}
    />
  );
}

export default App;
