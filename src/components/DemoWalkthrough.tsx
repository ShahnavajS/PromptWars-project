// ============================================
// StadiumIQ — Guided Demo Walkthrough
// 6-step live demo for hackathon judges
// ============================================

import React, { useState, useCallback, useEffect } from 'react';
import { Play, ChevronRight, ChevronLeft, X, Zap, Brain, MapPin, Bell, Shield, CheckCircle } from 'lucide-react';
import type { ScenarioEvent } from '../types';

interface DemoStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  highlight: string; // CSS selector hint for what to look at
  autoAction?: ScenarioEvent;
  duration: number; // seconds to pause on this step
}

const DEMO_STEPS: DemoStep[] = [
  {
    id: 1,
    title: 'Normal Operations',
    description: 'The stadium is operating normally. 5 AI agents monitor 45,000+ fans across 12 zones in real-time. Watch the heatmap — density levels are stable and green.',
    icon: <CheckCircle size={20} color="#10b981" />,
    highlight: 'stadium-map',
    duration: 5,
  },
  {
    id: 2,
    title: 'Crowd Spike Detected',
    description: 'Simulating a post-game exodus. All gates spike to 90%+ capacity. The Crowd Flow Agent and Safety Agent immediately escalate to CRITICAL status.',
    icon: <Zap size={20} color="#f59e0b" />,
    highlight: 'event-trigger',
    autoAction: 'post-game-exodus',
    duration: 6,
  },
  {
    id: 3,
    title: 'AI Agents React',
    description: 'Watch the Alert Feed — agents are generating real-time decisions. The Safety Agent has locked down congested zones. The Navigation Agent is computing optimal exit routes.',
    icon: <Brain size={20} color="#8b5cf6" />,
    highlight: 'alert-feed',
    duration: 5,
  },
  {
    id: 4,
    title: 'Gemini Cloud Reroute',
    description: 'A Firebase Cloud Function triggered Gemini 2.5 Flash on the backend. It analyzed crowd geometry and returned a structured JSON reroute decision with 92%+ confidence.',
    icon: <Shield size={20} color="#3b82f6" />,
    highlight: 'incident-report',
    duration: 5,
  },
  {
    id: 5,
    title: 'Live Map Updates',
    description: 'The Google Maps layer recolors zones in real-time: RED for congested, GREEN for safe. Directions API draws the optimal walking path to the least-crowded gate.',
    icon: <MapPin size={20} color="#ef4444" />,
    highlight: 'stadium-map',
    duration: 5,
  },
  {
    id: 6,
    title: 'Fan Gets Notified',
    description: 'The fan\'s PWA receives a push notification via Firebase: "🚨 AI Reroute — Proceed to Gate South." They see the updated route on their phone instantly.',
    icon: <Bell size={20} color="#10b981" />,
    highlight: 'fan-preview',
    duration: 5,
  },
];

interface DemoWalkthroughProps {
  onTriggerEvent: (event: ScenarioEvent) => void;
  isVisible: boolean;
  onClose: () => void;
}

const DemoWalkthrough: React.FC<DemoWalkthroughProps> = ({ onTriggerEvent, isVisible, onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState(DEMO_STEPS[0].duration);

  // Auto-advance timer
  useEffect(() => {
    if (!isPlaying || !isVisible) return;

    const step = DEMO_STEPS[currentStep];

    // Fire auto-action if this step has one
    if (step.autoAction) {
      onTriggerEvent(step.autoAction);
    }

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Advance to next step
          if (currentStep < DEMO_STEPS.length - 1) {
            const nextStep = currentStep + 1;
            setCurrentStep(nextStep);
            return DEMO_STEPS[nextStep].duration;
          } else {
            setIsPlaying(false);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentStep, isPlaying, isVisible, onTriggerEvent]);

  const handleNext = useCallback(() => {
    if (currentStep < DEMO_STEPS.length - 1) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      setCountdown(DEMO_STEPS[nextStep].duration);
      if (DEMO_STEPS[nextStep].autoAction) {
        onTriggerEvent(DEMO_STEPS[nextStep].autoAction!);
      }
    }
  }, [currentStep, onTriggerEvent]);

  const handlePrev = useCallback(() => {
    if (currentStep > 0) {
      const prevStep = currentStep - 1;
      setCurrentStep(prevStep);
      setCountdown(DEMO_STEPS[prevStep].duration);
    }
  }, [currentStep]);

  const handleStartDemo = useCallback(() => {
    setCurrentStep(0);
    setCountdown(DEMO_STEPS[0].duration);
    setIsPlaying(true);
    onTriggerEvent('reset');
  }, [onTriggerEvent]);

  if (!isVisible) return null;

  const step = DEMO_STEPS[currentStep];
  const progress = ((currentStep + 1) / DEMO_STEPS.length) * 100;

  return (
    <div
      className="demo-walkthrough-overlay"
      role="dialog"
      aria-label="Guided Demo Walkthrough"
      aria-modal="true"
    >
      <div className="demo-walkthrough-panel">
        {/* Header */}
        <div className="demo-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Brain size={18} color="#8b5cf6" />
            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
              StadiumIQ Live Demo
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {!isPlaying && (
              <button
                className="demo-play-btn"
                onClick={handleStartDemo}
                aria-label="Start automated demo"
              >
                <Play size={12} /> Auto-Play
              </button>
            )}
            {isPlaying && (
              <span style={{ fontSize: '0.7rem', color: 'var(--accent-blue)', fontWeight: 600 }}>
                ⏱ {countdown}s
              </span>
            )}
            <button
              onClick={onClose}
              className="demo-close-btn"
              aria-label="Close demo walkthrough"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="demo-progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="demo-progress-fill" style={{ width: `${progress}%` }} />
        </div>

        {/* Step Content */}
        <div className="demo-step-content" aria-live="polite">
          <div className="demo-step-number">
            {step.icon}
            <span>Step {step.id} of {DEMO_STEPS.length}</span>
          </div>
          <h3 className="demo-step-title">{step.title}</h3>
          <p className="demo-step-desc">{step.description}</p>
        </div>

        {/* Step Dots */}
        <div className="demo-dots" role="tablist" aria-label="Demo steps">
          {DEMO_STEPS.map((s, i) => (
            <button
              key={s.id}
              className={`demo-dot ${i === currentStep ? 'active' : ''} ${i < currentStep ? 'completed' : ''}`}
              onClick={() => {
                setCurrentStep(i);
                setCountdown(DEMO_STEPS[i].duration);
                setIsPlaying(false);
                if (s.autoAction) onTriggerEvent(s.autoAction);
              }}
              role="tab"
              aria-selected={i === currentStep}
              aria-label={`Step ${s.id}: ${s.title}`}
            />
          ))}
        </div>

        {/* Navigation */}
        <div className="demo-nav">
          <button
            className="demo-nav-btn"
            onClick={handlePrev}
            disabled={currentStep === 0}
            aria-label="Previous step"
          >
            <ChevronLeft size={14} /> Back
          </button>
          <button
            className="demo-nav-btn primary"
            onClick={handleNext}
            disabled={currentStep === DEMO_STEPS.length - 1}
            aria-label="Next step"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DemoWalkthrough;
