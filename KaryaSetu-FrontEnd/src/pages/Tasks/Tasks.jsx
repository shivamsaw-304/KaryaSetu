import { useCallback, useEffect, useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import {
  acceptTask,
  getMyTasks,
  getNearbyTasks,
  getTaskDetails,
} from '../../services/api'
import './Tasks.css'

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
  const [error, setError] = useState('')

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
        if (active) setSelectedTask(response.task)
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
    return () => { active = false }
  }, [selectedTaskId])

  const openTask = async (taskId) => {
    setError('')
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
              <div><dt>Budget</dt><dd>Rs. {Number(selectedTask.budget).toLocaleString('en-IN')}</dd></div>
              {selectedTask.address && (
                <div><dt>Address</dt><dd>{selectedTask.address}</dd></div>
              )}
            </dl>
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
                  <strong>Rs. {Number(task.budget).toLocaleString('en-IN')}</strong>
                  <button type="button" onClick={() => openTask(task.task_id)}>View details</button>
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
