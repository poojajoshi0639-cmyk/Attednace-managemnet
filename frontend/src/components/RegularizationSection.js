import { useEffect, useState } from 'react';
import { BellRing, Check, Clock3, Download, FileClock, X } from 'lucide-react';
import * as attendanceApi from '../api/attendanceApi';
import { formatTime12Hour, localDateKey } from '../utils/date';

const SHIFT_HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1));
const SHIFT_MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'));

const emptyForm = (user) => ({
  shiftId: user.shiftId ? String(user.shiftId) : '',
  date: localDateKey(),
  checkIn: '10:00',
  checkOut: '18:00',
  reason: '',
  attachment: null
});

function toTwentyFourHour(hour, minute, period) {
  const hour24 = (Number(hour) % 12) + (period === 'PM' ? 12 : 0);
  return `${String(hour24).padStart(2, '0')}:${minute}`;
}

function RegularizationTimeInput({ label, value, onChange }) {
  const [hourValue = '10', minuteValue = '00'] = String(value || '10:00').split(':');
  const hour24 = Number(hourValue);
  const hour = String((hour24 % 12) || 12);
  const minute = minuteValue.slice(0, 2);
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const update = (nextHour, nextMinute, nextPeriod) => onChange(toTwentyFourHour(nextHour, nextMinute, nextPeriod));

  return (
    <label className="regularization-clock-field">{label}
      <span>
        <select aria-label={`${label} hour`} value={hour} onChange={(event) => update(event.target.value, minute, period)}>
          {SHIFT_HOURS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <select aria-label={`${label} minute`} value={minute} onChange={(event) => update(hour, event.target.value, period)}>
          {SHIFT_MINUTES.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <select aria-label={`${label} AM or PM`} value={period} onChange={(event) => update(hour, minute, event.target.value)}>
          <option>AM</option><option>PM</option>
        </select>
      </span>
    </label>
  );
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result });
    reader.onerror = () => reject(new Error('Unable to read the selected file.'));
    reader.readAsDataURL(file);
  });
}

function statusClass(status) {
  return status === 'accepted' ? 'accepted' : status === 'rejected' ? 'rejected' : 'pending';
}

function totalHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return '0:00';
  const [startHour, startMinute] = checkIn.split(':').map(Number);
  const [endHour, endMinute] = checkOut.split(':').map(Number);
  let minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (minutes < 0) minutes += 24 * 60;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
}

function RegularizationSection({ user, token, regularizationNotifications }) {
  const isReviewer = ['admin', 'superadmin'].includes(user.role);
  const [activeTab, setActiveTab] = useState(() => {
    if (regularizationNotifications.requesterUnread > 0) return 'mine';
    return isReviewer ? 'review' : 'new';
  });
  const [form, setForm] = useState(() => emptyForm(user));
  const [myRequests, setMyRequests] = useState([]);
  const [inbox, setInbox] = useState([]);
  const [reviewNotes, setReviewNotes] = useState({});
  const [approvalDrafts, setApprovalDrafts] = useState({});
  const [editingRequestId, setEditingRequestId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [workingRequestId, setWorkingRequestId] = useState('');
  const [message, setMessage] = useState('');

  const loadRequests = async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      attendanceApi.getMyRegularizationRequests(token),
      isReviewer ? attendanceApi.getRegularizationInbox(token) : Promise.resolve([])
    ]);
    if (results[0].status === 'fulfilled') setMyRequests(results[0].value);
    else setMessage(results[0].reason.message || 'Could not load your requests.');
    if (results[1].status === 'fulfilled') setInbox(results[1].value);
    else setMessage(results[1].reason.message || 'Could not load review requests.');
    setLoading(false);
  };

  useEffect(() => {
    loadRequests();
  }, [token, user.id, isReviewer]);

  const submitRequest = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await attendanceApi.createRegularizationRequest(token, { ...form, shiftId: user.shiftId });
      setForm(emptyForm(user));
      setMessage('Request submitted to your reviewer.');
      await loadRequests();
      setActiveTab('mine');
    } catch (error) {
      setMessage(error.message || 'Could not submit the request.');
    } finally {
      setSaving(false);
    }
  };

  const decide = async (requestId, decision, details = {}) => {
    setWorkingRequestId(String(requestId));
    setMessage('');
    try {
      await attendanceApi.reviewRegularizationRequest(token, requestId, {
        ...details,
        decision,
        reviewerReason: details.reviewerReason ?? reviewNotes[String(requestId)] ?? ''
      });
      setEditingRequestId('');
      setMessage(`Request ${decision}. The requester will see the decision in My Requests.`);
      await loadRequests();
    } catch (error) {
      setMessage(error.message || 'Could not update this request.');
    } finally {
      setWorkingRequestId('');
    }
  };

  const beginApproval = (request) => {
    const key = String(request.id);
    setApprovalDrafts((current) => ({
      ...current,
      [key]: {
        checkIn: request.checkIn,
        checkOut: request.checkOut,
        attendanceStatus: 'Present'
      }
    }));
    setEditingRequestId(key);
  };

  const downloadAttachment = async (requestId) => {
    try {
      const file = await attendanceApi.getRegularizationAttachment(token, requestId);
      const response = await fetch(file.data);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage(error.message || 'Could not download the attachment.');
    }
  };

  const renderRequest = (request, review = false) => (
    <article className="regularization-request" key={request.id}>
      <div className="regularization-request-heading">
        <div>
          <strong>{request.requesterName || 'You'}</strong>
          <span>{request.requesterRole} · {request.shiftLabel} · {request.shiftStartTime && request.shiftEndTime ? `${formatTime12Hour(request.shiftStartTime)} - ${formatTime12Hour(request.shiftEndTime)} · ` : ''}{request.date}</span>
        </div>
        <span className={`regularization-status ${statusClass(request.status)}`}>{request.status}</span>
      </div>
      <div className="regularization-times">
        <span><small>{request.status === 'accepted' ? 'Approved check-in' : 'Check-in'}</small><strong>{formatTime12Hour(request.checkIn)}</strong></span>
        <span><small>{request.status === 'accepted' ? 'Approved check-out' : 'Check-out'}</small><strong>{formatTime12Hour(request.checkOut)}</strong></span>
        <span><small>{request.status === 'accepted' ? 'Final status' : 'Reviewer'}</small><strong>{request.status === 'accepted' ? request.finalStatus || 'Present' : request.reviewerName}</strong></span>
      </div>
      {request.status === 'accepted' && (request.requestedCheckIn !== request.checkIn || request.requestedCheckOut !== request.checkOut) && (
        <p className="regularization-original-times">Requested {formatTime12Hour(request.requestedCheckIn)} - {formatTime12Hour(request.requestedCheckOut)}</p>
      )}
      <p className="regularization-reason"><strong>Reason:</strong> {request.reason}</p>
      {request.reviewerReason && <p className="regularization-review-note"><strong>Review note:</strong> {request.reviewerReason}</p>}
      {request.hasAttachment && <button type="button" className="regularization-attachment" onClick={() => downloadAttachment(request.id)}><Download size={15} /> {request.attachmentName}</button>}
      {review && request.status === 'pending' && (
        editingRequestId === String(request.id) ? (
          <div className="regularization-approval-editor">
            <div className="regularization-review-fields">
              <RegularizationTimeInput label="Check-in" value={approvalDrafts[String(request.id)]?.checkIn || request.checkIn} onChange={(checkIn) => setApprovalDrafts((current) => ({ ...current, [String(request.id)]: { ...current[String(request.id)], checkIn } }))} />
              <RegularizationTimeInput label="Check-out" value={approvalDrafts[String(request.id)]?.checkOut || request.checkOut} onChange={(checkOut) => setApprovalDrafts((current) => ({ ...current, [String(request.id)]: { ...current[String(request.id)], checkOut } }))} />
              <label>Attendance status
                <select value={approvalDrafts[String(request.id)]?.attendanceStatus || 'Present'} onChange={(event) => setApprovalDrafts((current) => ({ ...current, [String(request.id)]: { ...current[String(request.id)], attendanceStatus: event.target.value } }))}>
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                </select>
              </label>
            </div>
            <textarea
              value={reviewNotes[String(request.id)] || ''}
              onChange={(event) => setReviewNotes((current) => ({ ...current, [String(request.id)]: event.target.value }))}
              maxLength="1000"
              rows="2"
              placeholder="Optional note for requester"
              aria-label="Optional review note"
            />
            <div className="regularization-approval-actions">
              <button type="button" className="regularization-accept" onClick={() => decide(request.id, 'accepted', approvalDrafts[String(request.id)])} disabled={workingRequestId === String(request.id)}><Check size={16} /> {workingRequestId === String(request.id) ? 'Submitting...' : 'Submit approval'}</button>
              <button type="button" className="regularization-reject" onClick={() => decide(request.id, 'rejected')} disabled={workingRequestId === String(request.id)}><X size={16} /> Reject</button>
              <button type="button" className="regularization-cancel" onClick={() => setEditingRequestId('')} disabled={workingRequestId === String(request.id)}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="regularization-review-actions">
            <textarea
              value={reviewNotes[String(request.id)] || ''}
              onChange={(event) => setReviewNotes((current) => ({ ...current, [String(request.id)]: event.target.value }))}
              maxLength="1000"
              rows="2"
              placeholder="Optional note for requester"
              aria-label="Optional review note"
            />
            <button type="button" className="regularization-accept" onClick={() => beginApproval(request)} disabled={workingRequestId === String(request.id)}><Check size={16} /> Accept</button>
            <button type="button" className="regularization-reject" onClick={() => decide(request.id, 'rejected')} disabled={workingRequestId === String(request.id)}><X size={16} /> Reject</button>
          </div>
        )
      )}
      {!review && request.status !== 'pending' && !request.requesterNotified && (
        <p className={`regularization-decision-notice ${statusClass(request.status)}`}><BellRing size={15} /> Request {request.status} by {request.reviewerName}.</p>
      )}
    </article>
  );

  return (
    <section className="regularization-page">
      <header className="regularization-page-header">
        <div><p className="eyebrow">Attendance correction</p><h2>Regularization</h2></div>
        <FileClock size={24} />
      </header>
      <nav className="regularization-tabs" aria-label="Regularization sections">
        <button type="button" className={activeTab === 'new' ? 'active' : ''} onClick={() => setActiveTab('new')}>New request</button>
        <button type="button" className={activeTab === 'mine' ? 'active' : ''} onClick={() => setActiveTab('mine')}>
          My requests {myRequests.filter((request) => request.status !== 'pending' && !request.requesterNotified).length > 0 && <span className="regularization-unread-count">{myRequests.filter((request) => request.status !== 'pending' && !request.requesterNotified).length}</span>}
        </button>
        {isReviewer && <button type="button" className={activeTab === 'review' ? 'active' : ''} onClick={() => setActiveTab('review')}>Review requests {inbox.filter((request) => request.status === 'pending').length > 0 && <span className="regularization-unread-count">{inbox.filter((request) => request.status === 'pending').length}</span>}</button>}
      </nav>

      {message && <p className="regularization-message" role="status">{message}</p>}
      {activeTab === 'new' && (
        <form className="regularization-form" onSubmit={submitRequest}>
          <label>Assigned shift
            <select value={form.shiftId} disabled>
              {!user.shiftId ? <option value="">No shift assigned</option> : <option value={String(user.shiftId)}>{user.shiftName || 'Assigned shift'}{user.shiftStartTime && user.shiftEndTime ? ` (${formatTime12Hour(user.shiftStartTime)} - ${formatTime12Hour(user.shiftEndTime)})` : ''}</option>}
            </select>
          </label>
          <label>Date<input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} required /></label>
          <div className="regularization-time-fields">
            <RegularizationTimeInput label="Check-in" value={form.checkIn} onChange={(checkIn) => setForm({ ...form, checkIn })} />
            <RegularizationTimeInput label="Check-out" value={form.checkOut} onChange={(checkOut) => setForm({ ...form, checkOut })} />
            <label>Total hours<output>{totalHours(form.checkIn, form.checkOut)}</output></label>
          </div>
          <label>Reason<textarea value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} minLength="5" maxLength="1000" rows="4" placeholder="Explain why the attendance needs correction" required /></label>
          <label>Attachment <span className="regularization-optional">Optional · PDF, Excel, Word, or image · max 5 MB</span>
            <input type="file" accept=".pdf,.xls,.xlsx,.doc,.docx,image/png,image/jpeg" onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.size > 5 * 1024 * 1024) {
                setMessage('Attachment must be 5 MB or smaller.');
                event.target.value = '';
                return;
              }
              try {
                const attachment = await readFile(file);
                setForm((current) => ({ ...current, attachment }));
                setMessage('');
              } catch (error) {
                setMessage(error.message);
              }
            }} />
          </label>
          {form.attachment && <p className="regularization-selected-file">Attached: {form.attachment.name}<button type="button" onClick={() => setForm({ ...form, attachment: null })}>Remove</button></p>}
          {!user.shiftId && <p className="regularization-message">Ask your superadmin to assign you a shift before submitting.</p>}
          <button type="submit" className="primary-btn" disabled={saving || !user.shiftId}>{saving ? 'Submitting...' : 'Submit request'}</button>
        </form>
      )}
      {activeTab === 'mine' && (
        <div className="regularization-list">
          {loading ? <p className="empty-state">Loading your requests...</p> : myRequests.length ? myRequests.map((request) => renderRequest(request)) : <p className="empty-state">You have not submitted any regularization requests.</p>}
        </div>
      )}
      {activeTab === 'review' && isReviewer && (
        <div className="regularization-list">
          {loading ? <p className="empty-state">Loading review requests...</p> : inbox.length ? inbox.map((request) => renderRequest(request, true)) : <p className="empty-state">No requests have been assigned to you.</p>}
        </div>
      )}
      {activeTab !== 'new' && <button type="button" className="regularization-refresh" onClick={loadRequests}><Clock3 size={15} /> Refresh requests</button>}
    </section>
  );
}

export default RegularizationSection;
