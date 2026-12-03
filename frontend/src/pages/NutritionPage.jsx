import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Droplets, Trash2, Utensils } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import MealCard from '../components/nutrition/MealCard'
import MealForm from '../components/nutrition/MealForm.jsx'
import NutritionHeader from '../components/nutrition/NutritionHeader'
import NutritionPreferences from '../components/nutrition/NutritionPreferences'
import {
  deleteMeal,
  getMeals,
  getNutritionRecommendations,
  getWaterIntake,
  logMeal,
  logWaterIntake,
} from '../services/nutritionService'

const MEAL_TABS = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'snack', label: 'Mid-Morning Snack' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'eveningSnack', label: 'Evening Snack' },
  { key: 'dinner', label: 'Dinner' },
]

export default function NutritionPage() {
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [meals, setMeals] = useState([])
  const [waterGlasses, setWaterGlasses] = useState(0)
  const [activeTab, setActiveTab] = useState('breakfast')
  const [loggingFoodId, setLoggingFoodId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const today = new Date().toISOString().split('T')[0]

  useEffect(() => {
    const load = async () => {
      try {
        const [response, mealsData, waterData] = await Promise.all([
          getNutritionRecommendations(),
          getMeals(today),
          getWaterIntake(today),
        ])
        setData(response)
        setMeals(mealsData)
        setWaterGlasses(Math.max(0, Math.min(8, waterData?.glasses ?? 0)))
      } catch (requestError) {
        if (requestError?.response?.status === 401) {
          navigate('/login', { replace: true })
          return
        }
        const message = requestError?.response?.data?.message || 'Unable to load nutrition guidance.'
        setError(message)
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [navigate, today])

  const refreshMeals = async () => {
    const mealsData = await getMeals(today)
    setMeals(mealsData)
  }

  const handleMealAdded = async () => {
    await refreshMeals()
  }

  const handleMealDelete = async (id) => {
    await deleteMeal(id)
    await refreshMeals()
  }

  const handleQuickLogMeal = async (meal) => {
    setLoggingFoodId(meal.foodId || meal.name)
    try {
      await logMeal({
        mealType: activeTab,
        name: meal.name,
        notes: `${meal.calories ?? '--'} kcal · Protein ${meal.protein ?? '--'}g`,
      })
      await refreshMeals()
    } catch {
      // ignore transient error
    } finally {
      setLoggingFoodId(null)
    }
  }

  const handleWaterChange = async (delta) => {
    const next = Math.max(0, Math.min(8, waterGlasses + delta))
    if (next === waterGlasses) return
    setWaterGlasses(next)
    try {
      await logWaterIntake(today, next)
    } catch {
      // revert if failed
      setWaterGlasses(waterGlasses)
    }
  }

  const recommendedMeals = data?.meals || {}
  const activeTabMeals = recommendedMeals[activeTab] || []
  const waterPercent = Math.round((waterGlasses / 8) * 100)

  if (loading) {
    return <div className="loading-screen">Preparing your personalized nutrition guidance...</div>
  }

  if (error) {
    return (
      <div className="shell-container narrow-shell">
        <div className="empty-state-panel">
          <h2>{error}</h2>
          <p>Complete your profile to receive personalized guidance.</p>
          <Link to="/profile-setup" className="btn btn-primary">Complete Profile</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="shell-container nutrition-page-shell">
      <div className="page-header-row">
        <NutritionHeader />
        <Link to="/dashboard" className="text-link back-link">
          <ArrowLeft size={16} /> Dashboard
        </Link>
      </div>

      {/* Top Summary Row: Current Preferences + Meals Logged Today + Water Intake Today */}
      <section className="nutrition-top-grid">
        <NutritionPreferences
          dietType={data?.preferences?.dietType}
          allergies={data?.preferences?.allergies}
          foodPreferences={data?.preferences?.foodPreferences}
        />

        <article className="info-panel nutrition-stat-card">
          <div className="panel-header">
            <Utensils size={18} />
            <h3>Meals Logged Today</h3>
          </div>
          <div className="nutrition-stat-value">
            <strong>{meals.length} / 4</strong>
            <span>meals recorded on {today}</span>
          </div>
          <div className="nutrition-progress-track">
            <div style={{ width: `${Math.min(100, (meals.length / 4) * 100)}%` }} />
          </div>
        </article>

        <article className="info-panel nutrition-stat-card">
          <div className="panel-header">
            <Droplets size={18} />
            <h3>Water Intake Today</h3>
          </div>
          <div className="nutrition-stat-value">
            <strong>{waterGlasses} / 8 glasses</strong>
            {waterGlasses >= 8 ? (
              <span className="water-goal-badge">
                <CheckCircle2 size={14} /> Daily goal reached!
              </span>
            ) : (
              <span>Daily target: 8 glasses</span>
            )}
          </div>
          <div className="nutrition-progress-track" aria-label="Daily water intake progress">
            <div style={{ width: `${waterPercent}%` }} />
          </div>
          <div className="exercise-actions" style={{ marginTop: '10px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={waterGlasses <= 0}
              onClick={() => handleWaterChange(-1)}
            >
              -
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={waterGlasses >= 8}
              onClick={() => handleWaterChange(1)}
            >
              +1 Glass
            </button>
          </div>
        </article>
      </section>

      {/* Logging Row: Log a Meal + Today's Logged Meals */}
      <section className="nutrition-logging-grid">
        <MealForm onMealAdded={handleMealAdded} />

        <div className="info-panel nutrition-logged-card">
          <div className="panel-header">
            <h3>Today&apos;s Logged Meals ({today})</h3>
          </div>
          {meals.length === 0 ? (
            <p className="muted-copy">No meals logged yet today. Add a meal on the left or click &ldquo;+ Log This Meal&rdquo; below.</p>
          ) : (
            <div className="tracking-record-list">
              {meals.map((meal) => (
                <article className="tracking-record" key={meal.id}>
                  <div>
                    <strong>{meal.name}</strong>
                    <p className="muted-copy">
                      {MEAL_TABS.find((t) => t.key === meal.mealType)?.label || meal.mealType}
                      {meal.notes ? ` · ${meal.notes}` : ''}
                    </p>
                  </div>
                  <div className="tracking-actions">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`Delete ${meal.name}`}
                      onClick={() => handleMealDelete(meal.id)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recommended Meals with Interactive Meal-Time Tabs */}
      <section className="info-panel nutrition-recommendations-panel">
        <div className="panel-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
          <h3>Recommended PCOD-Friendly Meals</h3>
          <p className="muted-copy" style={{ margin: 0 }}>
            Personalized to your saved diet &amp; allergy filters. Select a meal time to explore and log options.
          </p>
        </div>

        <div className="nutrition-tabs" role="tablist" aria-label="Meal time tabs">
          {MEAL_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`nutrition-tab-pill ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTabMeals.length === 0 ? (
          <p className="empty-inline">No tailored suggestions available for this meal time.</p>
        ) : (
          <div className="nutrition-meal-grid">
            {activeTabMeals.map((meal) => (
              <MealCard
                key={meal.foodId || meal.name}
                meal={meal}
                onLogMeal={handleQuickLogMeal}
                logging={loggingFoodId === (meal.foodId || meal.name)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
