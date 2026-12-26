'use client'

import React, { useEffect, useState } from 'react'
import { useField } from '@payloadcms/ui'

const StatisticsField: React.FC = () => {
  const { value: quizID } = useField<string | number>({ path: 'id' })
  const [stats, setStats] = useState<{ attempts: number; averagePercent: number; passed: number } | null>(null)
  useEffect(() => {
    if (!quizID) return
    fetch('/api/public-quizzes/' + encodeURIComponent(String(quizID)) + '/statistics', { credentials: 'include', cache: 'no-store' })
      .then((r) => r.ok ? r.json() : null).then((data) => { if (data) setStats(data) }).catch(() => {})
  }, [quizID])
  return <div className="field-type">
    <label className="field-label">Quiz statistics</label>
    {stats ? <p>Completed attempts: {stats.attempts}. Average score: {stats.averagePercent}%. Passed: {stats.passed}.</p> : <p>Statistics will appear after the first quizzes are completed.</p>}
  </div>
}
export default StatisticsField
