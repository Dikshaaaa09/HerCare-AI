import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Info } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const initialFormData = {
  age: '',
  height: '',
  weight: '',
  bmi: '',
  activityLevel: '',
  sleepHours: '',
  stressLevel: '',
  exerciseTypes: [],
  dietType: '',
  foodPreferences: [],
  allergies: [],
  eatingPattern: [],
  cycleRegularity: '',
  cycleLength: '',
  symptoms: [],
  symptomSeverity: '',
  profileCompleted: true,
}

const stepMeta = [
  { title: 'Basic Information', description: 'Age, height, weight, and BMI' },
  { title: 'Lifestyle', description: 'Movement, sleep, and stress patterns' },
  { title: 'Diet & Nutrition', description: 'Food preferences and eating routines' },
  { title: 'Menstrual & Symptoms', description: 'Cycle and symptom context' },
]

const optionGroups = {
  activityLevel: ['Sedentary', 'Lightly Active', 'Moderately Active', 'Very Active'],
  sleepHours: ['Less than 5 hours', '5–6 hours', '6–7 hours', '7–8 hours', 'More than 8 hours'],
  stressLevel: ['Low', 'Moderate', 'High'],
  exerciseTypes: ['Walking', 'Yoga', 'Strength Training', 'Running', 'Other'],
  dietType: ['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Other'],
  foodPreferences: ['Indian', 'Home-cooked', 'Mixed', 'Other'],
  allergies: ['None', 'Milk/Dairy', 'Gluten', 'Nuts', 'Other'],
  eatingPattern: ['Regular meals', 'Irregular meals', 'Frequent snacking', 'Other'],
  cycleRegularity: ['Regular', 'Sometimes Irregular', 'Frequently Irregular', 'Not Sure'],
  symptoms: ['Acne', 'Hair thinning', 'Excess hair growth', 'Fatigue', 'Mood changes', 'Other'],
  symptomSeverity: ['None', 'Mild', 'Moderate', 'Severe'],
}

const buildPayload = (formData) => {
  const height = Number(formData.height)
  const weight = Number(formData.weight)
  const bmi = height > 0 && weight > 0 ? weight / ((height / 100) ** 2) : null

  return {
    ...formData,
    age: Number(formData.age),
    height,
    weight,
    bmi: bmi ? Number(bmi.toFixed(1)) : null,
    exerciseTypes: formData.exerciseTypes || [],
    foodPreferences: formData.foodPreferences || [],
    allergies: formData.allergies || [],
    eatingPattern: formData.eatingPattern || [],
    symptoms: formData.symptoms || [],
    profileCompleted: true,
  }
}

export default function ProfileSetupPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const storageKey = user?.id ? `hercare_profile_draft:${user.id}` : null
  const [step, setStep] = useState(1)
  const [formData, setFormData] = useState(() => {
    const draft = storageKey ? localStorage.getItem(storageKey) : null
    if (!draft) return initialFormData

    try {
      return { ...initialFormData, ...JSON.parse(draft) }
    } catch {
      return initialFormData
    }
  })
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, JSON.stringify(formData))
    }
  }, [formData, storageKey])

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await api.get('/profile')
        const profile = response.data?.data?.profile
        if (profile) {
          setFormData((prev) => ({ ...prev, ...profile }))
        }
      } catch (error) {
        console.error('Failed to load profile draft', error)
      }
    }

    loadProfile()
  }, [])

  const bmiValue = useMemo(() => {
    const height = Number(formData.height)
    const weight = Number(formData.weight)
    if (!height || !weight || height <= 0 || weight <= 0) return null
    return (weight / ((height / 100) ** 2)).toFixed(1)
  }, [formData.height, formData.weight])

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
    setApiError('')
  }

  const toggleArrayValue = (field, value) => {
    setFormData((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : []
      const exists = current.includes(value)
      return {
        ...prev,
        [field]: exists ? current.filter((item) => item !== value) : [...current, value],
      }
    })
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  const validateCurrentStep = () => {
    const nextErrors = {}

    if (step === 1) {
      if (!formData.age) nextErrors.age = 'Age is required.'
      else if (Number(formData.age) < 18 || Number(formData.age) > 70) {
        nextErrors.age = 'Age must be between 18 and 70.'
      }
      if (!formData.height) nextErrors.height = 'Height is required.'
      else if (Number(formData.height) <= 0) nextErrors.height = 'Height must be positive.'
      if (!formData.weight) nextErrors.weight = 'Weight is required.'
      else if (Number(formData.weight) <= 0) nextErrors.weight = 'Weight must be positive.'
    }

    if (step === 2) {
      if (!formData.activityLevel) nextErrors.activityLevel = 'Please select your activity level.'
      if (!formData.sleepHours) nextErrors.sleepHours = 'Please select your average sleep range.'
      if (!formData.stressLevel) nextErrors.stressLevel = 'Please select your stress level.'
    }

    if (step === 3) {
      if (!formData.dietType) nextErrors.dietType = 'Please select your diet type.'
      if (!formData.foodPreferences || formData.foodPreferences.length === 0) {
        nextErrors.foodPreferences = 'Please choose at least one food preference.'
      }
    }

    if (step === 4) {
      if (!formData.cycleRegularity) nextErrors.cycleRegularity = 'Please select your cycle regularity.'
      if (!formData.cycleLength) nextErrors.cycleLength = 'Please enter your typical cycle length.'
      if (!formData.symptomSeverity) nextErrors.symptomSeverity = 'Please select symptom severity.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleNext = () => {
    if (!validateCurrentStep()) return
    setStep((prev) => Math.min(prev + 1, 4))
  }

  const handleBack = () => {
    setStep((prev) => Math.max(prev - 1, 1))
  }

  const handleSave = async () => {
    if (!validateCurrentStep()) return
    setIsSaving(true)
    setApiError('')
    setSuccessMessage('')

    try {
      const payload = buildPayload(formData)
      const response = await api.post('/profile', payload)
      if (response.data?.success) {
        if (storageKey) localStorage.removeItem(storageKey)
        setSuccessMessage('Your profile is ready!')
        navigate('/dashboard', { replace: true })
      }
    } catch (error) {
      const payload = error.response?.data
      setApiError(payload?.message || 'Unable to save your profile right now.')
      if (error.response?.status === 401) {
        navigate('/login', { replace: true })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const renderStep = () => {
    if (step === 1) {
      return (
        <div className="step-panel">
          <h3>Basic Information</h3>

          <div className="form-grid two-column">
            <div className="input-group">
              <label htmlFor="age">Age</label>
              <input
                id="age"
                type="number"
                min="18"
                max="70"
                value={formData.age}
                onChange={(event) => updateField('age', event.target.value)}
                className={errors.age ? 'input-error' : ''}
                placeholder="30"
              />
              {errors.age && <span className="field-error">{errors.age}</span>}
            </div>

            <div className="input-group">
              <label htmlFor="height">Height (cm)</label>
              <input
                id="height"
                type="number"
                min="1"
                step="0.1"
                value={formData.height}
                onChange={(event) => updateField('height', event.target.value)}
                className={errors.height ? 'input-error' : ''}
                placeholder="165"
              />
              {errors.height && <span className="field-error">{errors.height}</span>}
            </div>

            <div className="input-group">
              <label htmlFor="weight">Weight (kg)</label>
              <input
                id="weight"
                type="number"
                min="1"
                step="0.1"
                value={formData.weight}
                onChange={(event) => updateField('weight', event.target.value)}
                className={errors.weight ? 'input-error' : ''}
                placeholder="62"
              />
              {errors.weight && <span className="field-error">{errors.weight}</span>}
            </div>

            <div className="input-group bmi-box">
              <label>BMI</label>
              <div className="bmi-readout">{bmiValue ? `Your BMI: ${bmiValue}` : 'Your BMI: --'}</div>
            </div>
          </div>
        </div>
      )
    }

    if (step === 2) {
      return (
        <div className="step-panel">
          <h3>Lifestyle</h3>

          <div className="form-grid stacked">
            <div className="input-group">
              <label>Physical Activity Level</label>
              <div className="choice-grid">
                {optionGroups.activityLevel.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.activityLevel === item ? 'selected' : ''}`}
                    onClick={() => updateField('activityLevel', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.activityLevel && <span className="field-error">{errors.activityLevel}</span>}
            </div>

            <div className="input-group">
              <label>Average Sleep</label>
              <div className="choice-grid">
                {optionGroups.sleepHours.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.sleepHours === item ? 'selected' : ''}`}
                    onClick={() => updateField('sleepHours', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.sleepHours && <span className="field-error">{errors.sleepHours}</span>}
            </div>

            <div className="input-group">
              <label>Stress Level</label>
              <div className="choice-grid three-column">
                {optionGroups.stressLevel.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.stressLevel === item ? 'selected' : ''}`}
                    onClick={() => updateField('stressLevel', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.stressLevel && <span className="field-error">{errors.stressLevel}</span>}
            </div>

            <div className="input-group">
              <label>Exercise Types</label>
              <div className="choice-grid">
                {optionGroups.exerciseTypes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.exerciseTypes.includes(item) ? 'selected' : ''}`}
                    onClick={() => toggleArrayValue('exerciseTypes', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )
    }

    if (step === 3) {
      return (
        <div className="step-panel">
          <h3>Diet & Nutrition</h3>

          <div className="form-grid stacked">
            <div className="input-group">
              <label>Diet Type</label>
              <div className="choice-grid">
                {optionGroups.dietType.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.dietType === item ? 'selected' : ''}`}
                    onClick={() => updateField('dietType', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.dietType && <span className="field-error">{errors.dietType}</span>}
            </div>

            <div className="input-group">
              <label>Food Preferences</label>
              <div className="choice-grid">
                {optionGroups.foodPreferences.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.foodPreferences.includes(item) ? 'selected' : ''}`}
                    onClick={() => toggleArrayValue('foodPreferences', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.foodPreferences && <span className="field-error">{errors.foodPreferences}</span>}
            </div>

            <div className="input-group">
              <label>Allergies / Intolerances</label>
              <div className="choice-grid">
                {optionGroups.allergies.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.allergies.includes(item) ? 'selected' : ''}`}
                    onClick={() => toggleArrayValue('allergies', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="input-group">
              <label>Typical Eating Pattern</label>
              <div className="choice-grid">
                {optionGroups.eatingPattern.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`choice-button ${formData.eatingPattern.includes(item) ? 'selected' : ''}`}
                    onClick={() => toggleArrayValue('eatingPattern', item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className="step-panel">
        <h3>Menstrual & Symptom Information</h3>

        <div className="form-grid stacked">
          <div className="input-group">
            <label>Cycle Regularity</label>
            <div className="choice-grid three-column">
              {optionGroups.cycleRegularity.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`choice-button ${formData.cycleRegularity === item ? 'selected' : ''}`}
                  onClick={() => updateField('cycleRegularity', item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {errors.cycleRegularity && <span className="field-error">{errors.cycleRegularity}</span>}
          </div>

          <div className="input-group">
            <label htmlFor="cycleLength">Typical Cycle Length (days)</label>
            <input
              id="cycleLength"
              type="number"
              min="1"
              value={formData.cycleLength}
              onChange={(event) => updateField('cycleLength', event.target.value)}
              className={errors.cycleLength ? 'input-error' : ''}
              placeholder="28"
            />
            {errors.cycleLength && <span className="field-error">{errors.cycleLength}</span>}
          </div>

          <div className="input-group">
            <label>Relevant Symptoms</label>
            <div className="choice-grid">
              {optionGroups.symptoms.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`choice-button ${formData.symptoms.includes(item) ? 'selected' : ''}`}
                  onClick={() => toggleArrayValue('symptoms', item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="input-group">
            <label>Symptom Severity</label>
            <div className="choice-grid four-column">
              {optionGroups.symptomSeverity.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`choice-button ${formData.symptomSeverity === item ? 'selected' : ''}`}
                  onClick={() => updateField('symptomSeverity', item)}
                >
                  {item}
                </button>
              ))}
            </div>
            {errors.symptomSeverity && <span className="field-error">{errors.symptomSeverity}</span>}
          </div>

          <div className="helper-note">
            <Info size={16} />
            This information is used to personalize preventive guidance and does not diagnose PCOS.
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="profile-page shell-container">
      <div className="profile-header">
        <div>
          <span className="eyebrow">Profile setup</span>
          <h1>Complete your wellness profile</h1>
        </div>
        <Link to="/dashboard" className="text-link small-link">Skip to dashboard</Link>
      </div>

      <div className="progress-panel">
        <div className="progress-topline">
          <span>Step {step} of 4</span>
          <span>{stepMeta[step - 1].title}</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${(step / 4) * 100}%` }} />
        </div>
        <p>{stepMeta[step - 1].description}</p>
      </div>

      {apiError && <div className="form-alert error">{apiError}</div>}
      {successMessage && <div className="form-alert success"><CheckCircle2 size={16} /> {successMessage}</div>}

      {renderStep()}

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={handleBack} disabled={step === 1}>
          <ArrowLeft size={16} /> Back
        </button>

        {step < 4 ? (
          <button type="button" className="btn btn-primary" onClick={handleNext}>
            Next <ArrowRight size={16} />
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Profile'}
          </button>
        )}
      </div>
    </div>
  )
}
