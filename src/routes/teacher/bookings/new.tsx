import { Navigate } from 'react-router-dom'

export default function NewTeacherBookingRedirect() {
  return <Navigate to="/teacher/bookings" replace />
}
