import { useCallback, useEffect, useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import {
  acceptTask,
  cancelTask,
  completeTask,
  generateTaskOtp,
  getMyTasks,
  getNearbyTasks,
  getTaskDetails,
  startTask,
} from '../../services/api'
import './Tasks.css'

function formatElapsedDuration(seconds) {
  const totalSeconds = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const remainingSeconds = totalSeconds % 60
  return [hours, minutes, remainingSeconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

function elapsedSecondsBetween(startedAt, endedAt) {
  const start = Date.parse(startedAt)
  const end = typeof endedAt === 'number' ? endedAt : Date.parse(endedAt)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null
  return Math.max(0, Math.floor((end - start) / 1000))
}

function formatRupees(amount) {
  return `Rs. ${Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

function getPayoutUnit(basis) {
  if (basis === 'hourly') return 'hour'
  if (basis === 'daily') return 'day'
  if (basis === 'per_task') return 'task'
  return ''
}

function getBillableUnits(basis, seconds) {
  if (basis === 'hourly') return Math.max(1, Math.ceil(seconds / 3600))
  if (basis === 'daily') return Math.max(1, Math.ceil(seconds / (8 * 3600)))
  if (basis === 'per_task') return 1
  return null
}

function describeBillableUnits(basis, units) {
  if (basis === 'per_task') return `${units} fixed task amount`
  const unit = basis === 'daily' ? 'day' : 'hour'
  return `${units} started ${unit}${units === 1 ? '' : 's'}`
}

function Tasks({
  role,
  mode,
  selectedTaskId,
  activeNav,
  userName,
  unreadCount,
  onNavChange,
  onLogout,
  onNotificationsClick,
  onClearSelectedTask,
  locationLabel,
  onLocationSelected,
}) {
  const isHelper = role === 'helper'
  const isNearby = mode === 'nearby'
  const [tasks, setTasks] = useState([])
  const [selectedTask, setSelectedTask] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAccepting, setIsAccepting] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [isOtpBusy, setIsOtpBusy] = useState(false)
  const [clientOtp, setClientOtp] = useState('')
  const [clientOtpExpiry, setClientOtpExpiry] = useState('')
  const [helperOtp, setHelperOtp] = useState('')
  const [error, setError] = useState('')
  const [timerNow, setTimerNow] = useState(Date.now())

  const loadTasks = useCallback(async () => {
    try {
      const response = isNearby ? await getNearbyTasks() : await getMyTasks()
      setTasks(response.tasks || [])
      setError('')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsLoading(false)
    }
  }, [isNearby])

  useEffect(() => {
    let active = true
    const fetchTasks = async () => {
      try {
        const response = isNearby ? await getNearbyTasks() : await getMyTasks()
        if (active) {
          setTasks(response.tasks || [])
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      } finally {
        if (active) setIsLoading(false)
      }
    }

    fetchTasks()
    return () => { active = false }
  }, [isNearby])

  useEffect(() => {
    let active = true
    if (!selectedTaskId) return () => { active = false }
    getTaskDetails(selectedTaskId)
      .then((response) => {
        if (active) {
          setClientOtp('')
          setClientOtpExpiry('')
          setHelperOtp('')
          setSelectedTask(response.task)
        }
      })
      .catch((requestError) => {
        if (active) {
          setSelectedTask(null)
          setError(requestError.message)
        }
      })
    return () => { active = false }
  }, [selectedTaskId])

  const activeTaskId = selectedTask?.task_id
  const activeTaskStatus = selectedTask?.status
  useEffect(() => {
    if (!activeTaskId) return undefined
    let active = true
    const refreshSelectedTask = async () => {
      try {
        const response = await getTaskDetails(activeTaskId)
        if (active) {
          if (response.task.status !== activeTaskStatus) {
            setClientOtp('')
            setClientOtpExpiry('')
            setHelperOtp('')
          }
          setSelectedTask(response.task)
        }
      } catch (requestError) {
        if (active) setError(requestError.message)
      }
    }

    const timer = window.setInterval(refreshSelectedTask, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [activeTaskId, activeTaskStatus])

  useEffect(() => {
    if (selectedTask?.status !== 'in_progress' || !selectedTask.started_at) {
      return undefined
    }

    const updateTimer = () => setTimerNow(Date.now())
    updateTimer()
    const timer = window.setInterval(updateTimer, 1000)
    return () => window.clearInterval(timer)
  }, [selectedTask?.started_at, selectedTask?.status])

  const elapsedEnd = selectedTask?.status === 'completed' && selectedTask.completed_at
    ? selectedTask.completed_at
    : timerNow
  const elapsedSeconds = selectedTask?.duration_seconds
    ?? (selectedTask?.started_at
      ? elapsedSecondsBetween(selectedTask.started_at, elapsedEnd)
      : null)
  const billableUnits = elapsedSeconds === null
    ? null
    : selectedTask?.billable_units ?? getBillableUnits(selectedTask?.payout_basis, elapsedSeconds)
  const payoutUnit = getPayoutUnit(selectedTask?.payout_basis)
  const estimatedPayout = payoutUnit
    && billableUnits !== null
    && Number.isFinite(Number(selectedTask.payout_rate))
    ? Number(selectedTask.payout_rate) * billableUnits
    : null

  const openTask = async (taskId) => {
    setError('')
    setClientOtp('')
    setClientOtpExpiry('')
    setHelperOtp('')
    try {
      const response = await getTaskDetails(taskId)
      setSelectedTask(response.task)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  const handleAccept = async () => {
    if (!selectedTask) return
    setIsAccepting(true)
    setError('')
    try {
      const response = await acceptTask(selectedTask.task_id)
      setSelectedTask(response.task)
      await loadTasks()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsAccepting(false)
    }
  }

  const handleGenerateOtp = async (phase) => {
    if (!selectedTask) return
    setIsOtpBusy(true)
    setError('')
    try {
      const response = await generateTaskOtp(selectedTask.task_id, phase)
      setClientOtp(response.otp)
      setClientOtpExpiry(new Date(response.expires_at).toLocaleTimeString())
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsOtpBusy(false)
    }
  }

  const handleVerifyOtp = async (event) => {
    event.preventDefault()
    if (!selectedTask || helperOtp.length !== 6) return
    const phase = selectedTask.status === 'assigned' ? 'start' : 'completion'
    setIsOtpBusy(true)
    setError('')
    try {
      const response = phase === 'start'
        ? await startTask(selectedTask.task_id, helperOtp)
        : await completeTask(selectedTask.task_id, helperOtp)
      setSelectedTask(response.task)
      setTasks((currentTasks) => currentTasks.map((task) => (
        task.task_id === response.task.task_id ? response.task : task
      )))
      setHelperOtp('')
      setClientOtp('')
      setClientOtpExpiry('')
      await loadTasks()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsOtpBusy(false)
    }
  }

  const handleCancel = async (task) => {
    const helperNotice = task.status === 'assigned'
      ? ' The assigned Helper will be notified.'
      : ''
    if (!window.confirm(`Cancel "${task.title}"? This cannot be undone.${helperNotice}`)) {
      return
    }

    setIsCancelling(true)
    setError('')
    try {
      const response = await cancelTask(task.task_id)
      setTasks((currentTasks) => currentTasks.map((currentTask) => (
        currentTask.task_id === task.task_id ? response.task : currentTask
      )))
      setSelectedTask((currentTask) => (
        currentTask?.task_id === task.task_id ? response.task : currentTask
      ))
      await loadTasks()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsCancelling(false)
    }
  }

  const canCancel = (task) => (
    !isHelper && (task.status === 'open' || task.status === 'assigned')
  )

  const handleBackToTasks = () => {
    setSelectedTask(null)
    onClearSelectedTask?.()
  }

  const title = isNearby ? 'Tasks near you' : isHelper ? 'My accepted tasks' : 'My tasks'

  return (
    <div className="ks-tasks-page">
      <Navbar
        variant={isHelper ? 'helper' : 'client'}
        activeNav={activeNav}
        isLoggedIn
        userName={userName}
        unreadCount={unreadCount}
        onNavChange={onNavChange}
        onLogoutClick={onLogout}
        onNotificationsClick={onNotificationsClick}
        locationLabel={locationLabel}
        onLocationSelected={onLocationSelected}
      />
      <main className="ks-tasks-page__main">
        <header className="ks-tasks-page__header">
          <div>
            <h1>{title}</h1>
            <p>
              {isNearby
                ? 'Open tasks are matched to your service location and radius.'
                : 'Review task details and follow each task status here.'}
            </p>
          </div>
          {selectedTask && (
            <button type="button" className="ks-tasks-page__back" onClick={handleBackToTasks}>
              Back to tasks
            </button>
          )}
        </header>

        {error && <p className="ks-tasks-page__error" role="alert">{error}</p>}

        {selectedTask ? (
          <article className="ks-task-detail">
            <div className="ks-task-detail__top">
              <span className={`ks-task-detail__status ks-task-detail__status--${selectedTask.status}`}>
                {selectedTask.status.replace('_', ' ')}
              </span>
              {selectedTask.distance_km !== undefined && (
                <span>About {selectedTask.distance_km} km away</span>
              )}
            </div>
            <h2>{selectedTask.title}</h2>
            <p className="ks-task-detail__category">{selectedTask.category}</p>
            <p>{selectedTask.description}</p>
            <dl>
              <div><dt>Date</dt><dd>{selectedTask.required_date}</dd></div>
              <div><dt>Time</dt><dd>{selectedTask.required_time}</dd></div>
              <div>
                <dt>{payoutUnit ? `Payout rate (per ${payoutUnit})` : 'Budget'}</dt>
                <dd>
                  {formatRupees(selectedTask.payout_rate ?? selectedTask.budget)}
                  {payoutUnit ? ` / ${payoutUnit}` : ''}
                </dd>
              </div>
              {elapsedSeconds !== null && (
                <div>
                  <dt>Task timer</dt>
                  <dd className="ks-task-detail__timer">
                    {formatElapsedDuration(elapsedSeconds)}
                    {selectedTask.status === 'in_progress' ? ' (running)' : ''}
                  </dd>
                </div>
              )}
              {selectedTask.status === 'in_progress' && estimatedPayout !== null && (
                <div>
                  <dt>Current payout estimate</dt>
                  <dd>
                    {formatRupees(estimatedPayout)} (
                    {describeBillableUnits(selectedTask.payout_basis, billableUnits)})
                  </dd>
                </div>
              )}
              {selectedTask.total_payout !== undefined && (
                <div>
                  <dt>Final worker payout</dt>
                  <dd>{formatRupees(selectedTask.total_payout)}</dd>
                </div>
              )}
              {selectedTask.address && (
                <div><dt>Address</dt><dd>{selectedTask.address}</dd></div>
              )}
            </dl>
            {!isHelper && (selectedTask.status === 'assigned' || selectedTask.status === 'in_progress') && (
              <section className="ks-task-detail__otp" aria-live="polite">
                <h3>
                  {selectedTask.status === 'assigned'
                    ? 'Start verification code'
                    : 'Completion verification code'}
                </h3>
                <p>
                  Generate this code and share it with your Helper to verify the{' '}
                  {selectedTask.status === 'assigned' ? 'start' : 'completion'} of the task.
                </p>
                <button
                  type="button"
                  className="ks-task-detail__otp-button"
                  disabled={isOtpBusy}
                  onClick={() => handleGenerateOtp(
                    selectedTask.status === 'assigned' ? 'start' : 'completion',
                  )}
                >
                  {isOtpBusy
                    ? 'Generating code...'
                    : clientOtp
                      ? 'Generate a new code'
                      : `Generate ${selectedTask.status === 'assigned' ? 'start' : 'completion'} code`}
                </button>
                {clientOtp && (
                  <div className="ks-task-detail__otp-code">
                    <strong>{clientOtp}</strong>
                    <span>Expires at {clientOtpExpiry}. Share it only with your Helper.</span>
                  </div>
                )}
              </section>
            )}
            {isHelper && (selectedTask.status === 'assigned' || selectedTask.status === 'in_progress') && (
              <form className="ks-task-detail__otp" onSubmit={handleVerifyOtp}>
                <h3>{selectedTask.status === 'assigned' ? 'Start this task' : 'Complete this task'}</h3>
                <p>Ask the client for the current verification code.</p>
                <label htmlFor="ks-task-otp">Client verification code</label>
                <input
                  id="ks-task-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength="6"
                  value={helperOtp}
                  onChange={(event) => setHelperOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  required
                />
                <button
                  type="submit"
                  className="ks-task-detail__otp-button"
                  disabled={isOtpBusy || helperOtp.length !== 6}
                >
                  {isOtpBusy
                    ? 'Verifying code...'
                    : selectedTask.status === 'assigned'
                      ? 'Verify and start task'
                      : 'Verify and complete task'}
                </button>
              </form>
            )}
            {isHelper && isNearby && selectedTask.status === 'open' && (
              <button
                type="button"
                className="ks-task-detail__accept"
                disabled={isAccepting}
                onClick={handleAccept}
              >
                {isAccepting ? 'Accepting...' : 'Accept task'}
              </button>
            )}
            {canCancel(selectedTask) && (
              <button
                type="button"
                className="ks-task-detail__cancel"
                disabled={isCancelling}
                onClick={() => handleCancel(selectedTask)}
              >
                {isCancelling ? 'Cancelling task...' : 'Cancel task'}
              </button>
            )}
          </article>
        ) : isLoading ? (
          <p role="status">Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <section className="ks-tasks-page__empty">
            <h2>{isNearby ? 'No nearby tasks yet' : 'No tasks to show yet'}</h2>
            <p>
              {isNearby
                ? 'New tasks matching your location and availability will appear here.'
                : 'Tasks you post or accept will appear here.'}
            </p>
          </section>
        ) : (
          <div className="ks-task-list">
            {tasks.map((task) => (
              <article className="ks-task-card" key={task.task_id}>
                <div className="ks-task-card__main">
                  <span className={`ks-task-detail__status ks-task-detail__status--${task.status}`}>
                    {task.status.replace('_', ' ')}
                  </span>
                  <h2>{task.title}</h2>
                  <p>{task.category} · {task.required_date} · {task.required_time}</p>
                  {task.distance_km !== undefined && <p>About {task.distance_km} km away</p>}
                </div>
                <div className="ks-task-card__action">
                  <strong>
                    {formatRupees(task.payout_rate ?? task.budget)}
                    {getPayoutUnit(task.payout_basis)
                      ? ` / ${getPayoutUnit(task.payout_basis)}`
                      : ''}
                  </strong>
                  {task.total_payout !== undefined && (
                    <span>Final payout: {formatRupees(task.total_payout)}</span>
                  )}
                  <button type="button" onClick={() => openTask(task.task_id)}>View details</button>
                  {canCancel(task) && (
                    <button
                      type="button"
                      className="ks-task-card__cancel"
                      disabled={isCancelling}
                      onClick={() => handleCancel(task)}
                    >
                      {isCancelling ? 'Cancelling...' : 'Cancel task'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

export default Tasks
