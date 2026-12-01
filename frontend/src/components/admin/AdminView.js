import { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Calendar } from 'lucide-react';
import * as attendanceApi from '../../api/attendanceApi';
import { searchLocations } from '../../api/locationApi';
import { useLiveWorkingTime } from '../../utils/workingHours';
import { localDateKey } from '../../utils/date';
import AdminSidebar from './AdminSidebar';
import AdminProfileSection from './AdminProfileSection';
import LocationsSection from './LocationsSection';
import UserManagementSection from './UserManagementSection';
import ReportsSection from './ReportsSection';
import EmployeeDirectorySection from './EmployeeDirectorySection';
import OverviewSection from './OverviewSection';
import ReportModal from './ReportModal';
import ShiftSettingsSection from './ShiftSettingsSection';

const CITY_SUGGESTIONS = [
  'Raipur', 'Bhilai', 'Durg', 'Bilaspur', 'Delhi', 'New Delhi', 'Gurugram', 'Noida',
  'Mumbai', 'Pune', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad',
  'Jaipur', 'Lucknow', 'Indore', 'Bhopal', 'Nagpur', 'Chandigarh', 'Kochi', 'Surat'
];

function AdminView({
  user,
  regularizationNotifications,
  selectedDate,
  setSelectedDate,
  attendanceRole,
  setAttendanceRole,
  adminLogs,
  employees,
  organizationEmployees,
  organizationUsers,
  shifts,
  onCreateShift,
  onDeleteShift,
  onAssignUser,
  locations,
  selectedLocationId,
  setSelectedLocationId,
  employeeReport,
  employeeReportError,
  fetchEmployeeReport,
  reportStartDate,
  setReportStartDate,
  reportEndDate,
  setReportEndDate,
  handleAddEmployee,
  handleDeleteEmployee,
  handleUpdateEmployee,
  handleAddAdmin,
  handleUpdateAdmin,
  handleUpdateProfile,
  handleAddLocation,
  handleDeleteLocation,
  handleDeleteAdmin,
  refreshAdminLogs,
  regularizationSection,
  leaveSection,
  calendarSection,
  leaveNotifications,
  handleLogout,
  token
}) {
  const [form, setForm] = useState({ name: '', position: '', username: '', password: '', age: '', employeeCode: '', locationId: '', role: 'employee', leaveEntitlements: { paid: 12, unpaid: 0, birthday: 1, paternity: 15 } });
  const [message, setMessage] = useState('');
  const [profileForm, setProfileForm] = useState({ name: user.name || '', position: user.position || '', username: user.username || '', age: user.age || '', password: '' });
  const [profileMessage, setProfileMessage] = useState('');
  const sectionKey = `attendance-admin-section-${user.id}`;
  const sections = user.role === 'superadmin'
    ? ['overview', 'profile', 'locations', 'shifts', 'users', 'reports', 'employees', 'regularization', 'calendar', 'leave']
    : ['overview', 'profile', 'locations', 'shifts', 'users', 'reports', 'employees', 'regularization', 'calendar', 'leave'];
  const [activeSection, setActiveSection] = useState(() => {
    const savedSection = window.sessionStorage.getItem(sectionKey);
    return sections.includes(savedSection) ? savedSection : 'overview';
  });
  const [sectionHistory, setSectionHistory] = useState([]);
  const [reportEmployeeId, setReportEmployeeId] = useState('');
  const [reportEmployeeSearch, setReportEmployeeSearch] = useState('');
  const [reportTargetRole, setReportTargetRole] = useState('employee');
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [managementAction, setManagementAction] = useState('add-employee');
  const [attendanceFilter, setAttendanceFilter] = useState('all');
  const [directoryRole, setDirectoryRole] = useState('employee');
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [adminAttendance, setAdminAttendance] = useState({ checkIn: null, checkOut: null, workingHours: null });
  const [adminAttendanceHistory, setAdminAttendanceHistory] = useState([]);
  const [adminAttendanceMessage, setAdminAttendanceMessage] = useState('');
  const [isProfileEditing, setIsProfileEditing] = useState(false);
  const [deleteSearch, setDeleteSearch] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [employeeLocationSearch, setEmployeeLocationSearch] = useState('');
  const [showOrganizationEmployees, setShowOrganizationEmployees] = useState(false);
  const [worldLocationSuggestions, setWorldLocationSuggestions] = useState([]);
  const live = useLiveWorkingTime(adminAttendance);

  useEffect(() => window.sessionStorage.setItem(sectionKey, activeSection), [activeSection, sectionKey]);

  const navigateSection = (section) => {
    if (section === activeSection) return;
    if (section !== 'overview' && attendanceRole === 'admin') setAttendanceRole('employee');
    setSectionHistory((history) => [...history, activeSection]);
    setActiveSection(section);
  };

  const goBack = () => {
    const previousSection = sectionHistory[sectionHistory.length - 1] || 'overview';
    setSectionHistory((history) => history.slice(0, -1));
    setActiveSection(previousSection);
  };

  const availableLocationSuggestions = Array.from(new Set([
    ...locations.map((location) => location.name),
    ...CITY_SUGGESTIONS,
    ...worldLocationSuggestions.map((location) => location.name)
  ])).filter((location) => location.toLowerCase().includes(locationName.toLowerCase()));

  useEffect(() => {
    if (user.role !== 'superadmin' || locationName.trim().length < 2) {
      setWorldLocationSuggestions([]);
      return undefined;
    }
    const timer = window.setTimeout(async () => {
      try {
        setWorldLocationSuggestions(await searchLocations(token, locationName));
      } catch (error) {
        setWorldLocationSuggestions([]);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [locationName, token, user.role]);

  const loadAdminAttendance = async () => {
    try {
      setAdminAttendance(await attendanceApi.getAttendanceStatus(token, user.id, selectedDate));
      setAdminAttendanceHistory(await attendanceApi.getAttendanceHistory(token, user.id));
    } catch (error) {
      setAdminAttendance({ checkIn: null, checkOut: null, workingHours: null });
      setAdminAttendanceHistory([]);
    }
  };

  useEffect(() => {
    loadAdminAttendance();
    const timer = window.setInterval(loadAdminAttendance, 60_000);
    return () => window.clearInterval(timer);
  }, [user.id, token, selectedDate]);

  const handleAdminCheckIn = async () => {
    try {
      const data = await attendanceApi.checkIn(token);
      setAdminAttendance(data.data);
      setAdminAttendanceHistory(await attendanceApi.getAttendanceHistory(token, user.id));
      setAdminAttendanceMessage('Check-in recorded successfully.');
    } catch (error) {
      setAdminAttendanceMessage(error.message || 'Check-in failed.');
    }
  };

  const handleAdminCheckOut = async () => {
    try {
      const data = await attendanceApi.checkOut(token);
      setAdminAttendance(data.data);
      setAdminAttendanceHistory(await attendanceApi.getAttendanceHistory(token, user.id));
      setAdminAttendanceMessage('Check-out recorded successfully.');
    } catch (error) {
      setAdminAttendanceMessage(error.message || 'Check-out failed.');
    }
  };

  const submitEmployee = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      if (managementAction === 'add-location') {
        await handleAddLocation(locationName);
        setLocationName('');
      } else if (managementAction === 'add-admin') {
        await handleAddAdmin(form);
      } else {
        await handleAddEmployee(form);
      }
      setForm({ name: '', position: '', username: '', password: '', age: '', employeeCode: '', locationId: '', role: 'employee', leaveEntitlements: { paid: 12, unpaid: 0, birthday: 1, paternity: 15 } });
      setMessage(managementAction === 'add-location' ? 'Location added successfully.' : managementAction === 'add-admin' ? 'Admin added successfully.' : 'Employee added successfully.');
    } catch (err) {
      setMessage(err.message || 'Unable to add employee.');
    }
  };

  const removeEmployee = async (employeeId) => {
    try {
      await handleDeleteEmployee(employeeId);
      setMessage('Employee removed successfully.');
    } catch (err) {
      setMessage(err.message || 'Unable to remove employee.');
    }
  };

  const removeAdmin = async (adminId) => {
    try {
      await handleDeleteAdmin(adminId);
      setMessage('Admin removed successfully.');
    } catch (err) {
      setMessage(err.message || 'Unable to remove admin.');
    }
  };

  const saveOwnProfile = async (event) => {
    event.preventDefault();
    setProfileMessage('');
    try {
      await handleUpdateProfile(profileForm);
      setProfileForm((current) => ({ ...current, password: '' }));
      setProfileMessage('Profile updated successfully.');
      setIsProfileEditing(false);
    } catch (error) {
      setProfileMessage(error.message || 'Unable to update profile.');
    }
  };

  const reportCount = adminLogs.filter((log) => log.arrivalStatus === 'Late').length;
  const checkedInEmployees = Array.from(new Map(adminLogs.filter((log) => log.attendanceStatus === 'Present').map((log) => [log.userId || log.name, log])).values());
  const activeCount = checkedInEmployees.length;
  const absentCount = adminLogs.filter((log) => log.attendanceStatus === 'Absent').length;
  const locationEmployeeDirectory = employees.filter((employee) => employee.role === 'employee' && (!selectedLocationId || String(employee.locationId) === String(selectedLocationId)));
  const locationLogs = adminLogs;
  const presentLocationEmployees = locationLogs.filter((log) => log.attendanceStatus === 'Present');
  const locationsById = new Map(locations.map((location) => [String(location.id), location]));
  const locationAttendanceGroups = Array.from(presentLocationEmployees.reduce((groups, employee) => {
    const locationKey = employee.locationId != null
      ? String(employee.locationId)
      : `name:${employee.locationName || 'unassigned'}`;
    if (!groups.has(locationKey)) {
      groups.set(locationKey, {
        location: locationsById.get(locationKey) || {
          id: locationKey,
          name: employee.locationName || 'Unassigned location'
        },
        presentEmployees: []
      });
    }
    groups.get(locationKey).presentEmployees.push(employee);
    return groups;
  }, new Map()).values());
  const presentEmployeeIds = new Set(presentLocationEmployees.map((employee) => String(employee.userId)));
  const absentLocationEmployees = locationEmployeeDirectory.filter((employee) => !presentEmployeeIds.has(String(employee.id)));
  const visibleLogs = attendanceFilter === 'all'
    ? adminLogs
    : attendanceFilter === 'Present'
      ? adminLogs.filter((log) => log.attendanceStatus === 'Present')
      : attendanceFilter === 'Late'
        ? adminLogs.filter((log) => log.arrivalStatus === 'Late')
        : adminLogs.filter((log) => log.attendanceStatus === 'Absent');
  const directoryEmployees = employees.filter((employee) => {
    if (employee.role !== directoryRole) return false;
    if (directoryRole !== 'employee' || !employeeLocationSearch.trim()) return true;
    return String(employee.locationName || '').toLowerCase().includes(employeeLocationSearch.trim().toLowerCase());
  });
  const locationAdmins = employees.filter((employee) => employee.role === 'admin' && (!selectedLocationId || String(employee.locationId) === String(selectedLocationId)));
  const managementEmployees = employees.filter((employee) => {
    const selectedRole = managementAction === 'delete-admin' ? 'admin' : 'employee';
    const searchValue = deleteSearch.toLowerCase();
    return employee.role === selectedRole && [employee.name, employee.username, employee.position].some((value) => String(value || '').toLowerCase().includes(searchValue));
  });
  const todayDate = localDateKey();
  const isTodaySelected = selectedDate === todayDate;
  const adminStatusLabel = adminAttendance.activeSessionStartedAt ? 'Currently working' : adminAttendance.sessionCount ? 'Shift completed' : 'Not checked in';

  const startEditingEmployee = (employee) => {
    setEditingEmployee(employee);
    setEditForm({ name: employee.name || '', position: employee.position || '', username: employee.username || '', password: '', age: employee.age || '', employeeCode: employee.employeeCode || '', leaveEntitlements: employee.leaveEntitlements || { paid: 12, unpaid: 0, birthday: 1, paternity: 15 } });
  };

  const startEditingAdmin = (admin) => {
    setEditingAdmin(admin);
    setEditForm({ name: admin.name || '', position: admin.position || '', username: admin.username || '', password: '', age: admin.age || '', locationId: admin.locationId || '' });
  };

  const saveEmployee = async (event) => {
    event.preventDefault();
    try {
      await handleUpdateEmployee(editingEmployee.id, editForm);
      setMessage('Employee profile updated successfully.');
      setEditingEmployee(null);
      setEditForm(null);
    } catch (err) {
      setMessage(err.message || 'Unable to update employee.');
    }
  };

  const saveAdmin = async (event) => {
    event.preventDefault();
    try {
      await handleUpdateAdmin(editingAdmin.id, editForm);
      setMessage('Admin profile updated successfully.');
      setEditingAdmin(null);
      setEditForm(null);
    } catch (err) {
      setMessage(err.message || 'Unable to update admin.');
    }
  };

  return (
    <div className="dashboard-shell">
      <AdminSidebar user={user} regularizationNotifications={regularizationNotifications} leaveNotifications={leaveNotifications} activeSection={activeSection} setActiveSection={navigateSection} handleLogout={handleLogout} />
      <main className="dashboard-main">
        <header className="topbar">
          <div><h1>Admin Control Desk</h1></div>
          <div className="topbar-actions">
            {(activeSection !== 'overview' || sectionHistory.length > 0) && (
              <button type="button" className="admin-back-button" onClick={goBack} aria-label="Go back" title="Back">
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="date-picker">
              <Calendar size={16} />
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
            </div>
            <button type="button" className="notification-btn" aria-label="Open regularization notifications" onClick={() => navigateSection('regularization')}>
              <Bell size={18} />
              {(regularizationNotifications.requesterUnread + regularizationNotifications.reviewPending) > 0 && <span className="notification-indicator" />}
            </button>
          </div>
        </header>

        {activeSection === 'profile' && (
          <AdminProfileSection
            user={user}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            isTodaySelected={isTodaySelected}
            adminStatusLabel={adminStatusLabel}
            adminAttendance={adminAttendance}
            live={live}
            handleAdminCheckIn={handleAdminCheckIn}
            handleAdminCheckOut={handleAdminCheckOut}
            adminAttendanceMessage={adminAttendanceMessage}
            adminAttendanceHistory={adminAttendanceHistory}
            isProfileEditing={isProfileEditing}
            setIsProfileEditing={setIsProfileEditing}
            profileForm={profileForm}
            setProfileForm={setProfileForm}
            saveOwnProfile={saveOwnProfile}
            profileMessage={profileMessage}
            setProfileMessage={setProfileMessage}
          />
        )}
        {activeSection === 'locations' && (
          <LocationsSection
            locations={locations}
            locationSearch={locationSearch}
            setLocationSearch={setLocationSearch}
            selectedLocationId={selectedLocationId}
            setSelectedLocationId={setSelectedLocationId}
            shifts={shifts}
            handleAddLocation={handleAddLocation}
            handleDeleteLocation={handleDeleteLocation}
            locationName={locationName}
            setLocationName={setLocationName}
            availableLocationSuggestions={availableLocationSuggestions}
            form={form}
            setForm={setForm}
            handleAddAdmin={handleAddAdmin}
            setMessage={setMessage}
            message={message}
            locationAdmins={locationAdmins}
            presentLocationEmployees={presentLocationEmployees}
            absentLocationEmployees={absentLocationEmployees}
            locationEmployeeDirectory={locationEmployeeDirectory}
            locationLogs={locationLogs}
          />
        )}
        {activeSection === 'shifts' && (
          <ShiftSettingsSection
            userRole={user.role}
            employees={user.role === 'superadmin' ? organizationUsers : employees}
            shifts={shifts}
            onCreateShift={onCreateShift}
            onDeleteShift={onDeleteShift}
            onAssignUser={onAssignUser}
          />
        )}
        {activeSection === 'users' && (
          <UserManagementSection
            user={user}
            managementAction={managementAction}
            setManagementAction={setManagementAction}
            setMessage={setMessage}
            setDeleteSearch={setDeleteSearch}
            submitEmployee={submitEmployee}
            form={form}
            setForm={setForm}
            locations={locations}
            shifts={shifts}
            deleteSearch={deleteSearch}
            managementEmployees={managementEmployees}
            removeAdmin={removeAdmin}
            removeEmployee={removeEmployee}
            message={message}
          />
        )}
        {activeSection === 'reports' && (
          <ReportsSection
            employees={user.role === 'superadmin' ? organizationUsers : employees}
            userRole={user.role}
            reportTargetRole={reportTargetRole}
            setReportTargetRole={setReportTargetRole}
            reportEmployeeSearch={reportEmployeeSearch}
            setReportEmployeeSearch={setReportEmployeeSearch}
            setReportEmployeeId={setReportEmployeeId}
            reportEmployeeId={reportEmployeeId}
            reportStartDate={reportStartDate}
            setReportStartDate={setReportStartDate}
            reportEndDate={reportEndDate}
            setReportEndDate={setReportEndDate}
            fetchEmployeeReport={(employeeId, reportToken, startDate, endDate) => fetchEmployeeReport(employeeId, reportToken, startDate, endDate, reportTargetRole)}
            token={token}
            setIsReportOpen={setIsReportOpen}
          />
        )}
        {activeSection === 'regularization' && regularizationSection}
        {activeSection === 'calendar' && calendarSection}
        {activeSection === 'leave' && leaveSection}
        {activeSection === 'employees' && (
          <EmployeeDirectorySection
            directoryRole={directoryRole}
            setDirectoryRole={setDirectoryRole}
            directoryEmployees={directoryEmployees}
            employeeLocationSearch={employeeLocationSearch}
            setEmployeeLocationSearch={setEmployeeLocationSearch}
            user={user}
            startEditingAdmin={startEditingAdmin}
            startEditingEmployee={startEditingEmployee}
            editingEmployee={editingEmployee}
            editingAdmin={editingAdmin}
            editForm={editForm}
            setEditForm={setEditForm}
            setEditingEmployee={setEditingEmployee}
            setEditingAdmin={setEditingAdmin}
            saveEmployee={saveEmployee}
            saveAdmin={saveAdmin}
            locations={locations}
          />
        )}
        {activeSection === 'overview' && (
          <OverviewSection
            user={user}
            selectedDate={selectedDate}
            setSelectedDate={setSelectedDate}
            attendanceRole={attendanceRole}
            setAttendanceRole={setAttendanceRole}
            showOrganizationEmployees={showOrganizationEmployees}
            setShowOrganizationEmployees={setShowOrganizationEmployees}
            organizationEmployees={organizationEmployees}
            attendanceFilter={attendanceFilter}
            setAttendanceFilter={setAttendanceFilter}
            adminLogs={adminLogs}
            activeCount={activeCount}
            absentCount={absentCount}
            reportCount={reportCount}
            checkedInEmployees={checkedInEmployees}
            locationAttendanceGroups={locationAttendanceGroups}
            visibleLogs={visibleLogs}
          />
        )}

        {isReportOpen && <ReportModal employeeReport={employeeReport} employeeReportError={employeeReportError} onClose={() => setIsReportOpen(false)} />}
      </main>
    </div>
  );
}

export default AdminView;
