import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { checkBackendHealth } from '../services/healthService.js'

const features = [
  {
    title: 'Upload Prescriptions',
    description: "Securely upload your doctor's prescription. We use advanced OCR to read and extract all medication details accurately.",
    icon: '📄',
  },
  {
    title: 'AI-Powered Explanations',
    description: 'Receive clear, patient-friendly explanations of your prescription in simple language — not medical jargon.',
    icon: '🤖',
  },
  {
    title: 'Medication Reminders',
    description: 'Never miss a dose. Set up smart medication schedules and receive timely reminders on your preferred device.',
    icon: '⏰',
  },
  {
    title: 'Multilingual Support',
    description: 'Interact in your preferred Indian language. Full support for Hindi, Tamil, Telugu, Kannada, Bengali, and Marathi.',
    icon: '🌐',
  },
]

export default function LandingPage() {
  const [backendStatus, setBackendStatus] = useState('checking')

  useEffect(() => {
    checkBackendHealth()
      .then(() => setBackendStatus('online'))
      .catch(() => setBackendStatus('offline'))
  }, [])

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-blue-700 via-blue-600 to-teal-500 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">
          <div className="max-w-3xl">
            <span className="inline-block bg-white/20 text-white text-xs font-semibold px-3 py-1 rounded-full mb-4 uppercase tracking-wide">
              AI-Powered Healthcare
            </span>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-tight mb-6">
              AI-Powered<br />
              <span className="text-teal-200">Prescription</span> Intelligence
            </h1>
            <p className="text-lg md:text-xl text-blue-100 mb-8 leading-relaxed">
              Upload your doctor's prescription and let our AI help you understand your medications,
              manage your schedules, and never miss a dose — in your own language.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                to="/patient/dashboard"
                className="bg-white text-blue-700 font-semibold px-6 py-3 rounded-lg hover:bg-blue-50 transition-colors shadow-md"
              >
                Patient Portal →
              </Link>
              <Link
                to="/pharmacy/dashboard"
                className="border-2 border-white text-white font-semibold px-6 py-3 rounded-lg hover:bg-white/10 transition-colors"
              >
                Pharmacy Portal
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Backend status indicator (dev helper) */}
      <div className="bg-gray-100 border-b border-gray-200 py-2">
        <div className="max-w-7xl mx-auto px-4 text-sm text-gray-500 flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full inline-block ${
              backendStatus === 'online' ? 'bg-green-500' : backendStatus === 'offline' ? 'bg-red-400' : 'bg-yellow-400'
            }`}
          ></span>
          Backend API:{' '}
          {backendStatus === 'checking' ? 'Checking...' : backendStatus === 'online' ? 'Connected' : 'Offline (start the server)'}
        </div>
      </div>

      {/* Features Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-3">Why MediScript AI?</h2>
            <p className="text-gray-500 text-lg max-w-2xl mx-auto">
              A complete medication management companion designed with Indian patients in mind.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map(feature => (
              <div
                key={feature.title}
                className="bg-gray-50 border border-gray-100 rounded-xl p-6 hover:shadow-md transition-shadow"
              >
                <div className="text-3xl mb-3">{feature.icon}</div>
                <h3 className="text-lg font-semibold text-gray-800 mb-2">{feature.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="bg-teal-600 text-white py-12">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl md:text-3xl font-bold mb-4">
            Safe. Simple. Multilingual.
          </h2>
          <p className="text-teal-100 mb-6">
            MediScript AI assists patients in following doctor-approved instructions.
            It never diagnoses, prescribes, or modifies a doctor's prescription.
          </p>
          <Link
            to="/patient/dashboard"
            className="bg-white text-teal-700 font-semibold px-8 py-3 rounded-lg hover:bg-teal-50 transition-colors inline-block"
          >
            Get Started
          </Link>
        </div>
      </section>
    </div>
  )
}
