// ============================================
// StadiumIQ — AI Incident Report Panel
// Gemini-generated natural language summaries
// ============================================

import React, { useState, useEffect, useRef } from 'react';
import { Brain, Loader, ChevronRight } from 'lucide-react';
import type { Zone, AgentAlert, ScenarioEvent } from '../types';
import { generateIncidentSummary, type GeminiSummary } from '../services/gemini';

interface IncidentReportProps {
  activeScenario: ScenarioEvent | null;
  zones: Zone[];
  alerts: AgentAlert[];
}

const RISK_COLORS: Record<string, string> = {
  low: 'var(--color-success)',
  moderate: 'var(--color-warning)',
  high: '#f97316',
  critical: 'var(--color-danger)',
};

const ZONE_BY_SCENARIO: Record<Exclude<ScenarioEvent, 'reset'>, string> = {
  'medical-emergency': 'north-stand',
  'crowd-fight': 'se-corner',
  'halftime-surge': 'north-stand',
  'post-game-exodus': 'gate-north',
  'weather-delay': 'north-stand',
};

const IncidentReport: React.FC<IncidentReportProps> = ({ activeScenario, zones, alerts }) => {
  const [reportState, setReportState] = useState<{ scenario: ScenarioEvent; report: GeminiSummary } | null>(null);
  const requestedScenarioRef = useRef<ScenarioEvent | null>(null);

  useEffect(() => {
    if (!activeScenario || activeScenario === 'reset') {
      requestedScenarioRef.current = null;
      return;
    }

    // Only generate a report when a new critical scenario activates.
    if (requestedScenarioRef.current === activeScenario) {
      return;
    }

    requestedScenarioRef.current = activeScenario;
    const targetZoneId = ZONE_BY_SCENARIO[activeScenario];
    const zone = zones.find(z => z.id === targetZoneId) || zones[0];
    let cancelled = false;

    generateIncidentSummary(activeScenario, zone, alerts)
      .then(summary => {
        if (!cancelled) {
          setReportState({ scenario: activeScenario, report: summary });
        }
      })
      .catch(() => {
        if (!cancelled) {
          requestedScenarioRef.current = null;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeScenario, alerts, zones]);

  const report = reportState?.scenario === activeScenario ? reportState.report : null;
  const loading = Boolean(
    activeScenario &&
    activeScenario !== 'reset' &&
    !report
  );

  if (!report && !loading) return null;

  return (
    <div className="glass-card" style={{
      padding: '0.85rem',
      marginBottom: '0.5rem',
      border: report ? `1px solid ${RISK_COLORS[report.riskLevel]}33` : '1px solid var(--border-subtle)',
      animation: 'slideInUp 0.4s ease-out',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        marginBottom: '0.6rem',
      }}>
        <div style={{
          width: '28px',
          height: '28px',
          borderRadius: 'var(--radius-sm)',
          background: 'linear-gradient(135deg, #8b5cf6, #6366f1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 12px rgba(139, 92, 246, 0.3)',
        }}>
          <Brain size={14} color="white" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Gemini AI Analysis
          </div>
          <div style={{ fontSize: '0.6rem', color: 'var(--text-dim)' }}>
            Powered by Gemini 2.0 Flash
          </div>
        </div>
        {report && (
          <span style={{
            padding: '0.15rem 0.45rem',
            borderRadius: '10px',
            fontSize: '0.6rem',
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            background: `${RISK_COLORS[report.riskLevel]}20`,
            color: RISK_COLORS[report.riskLevel],
            border: `1px solid ${RISK_COLORS[report.riskLevel]}40`,
          }}>
            {report.riskLevel} risk
          </span>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.75rem 0',
          color: 'var(--text-secondary)',
          fontSize: '0.75rem',
        }}>
          <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} />
          Analyzing incident with Gemini AI...
        </div>
      )}

      {/* Report Content */}
      {report && (
        <>
          {/* Summary */}
          <div style={{
            fontSize: '0.76rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.55,
            marginBottom: '0.6rem',
            padding: '0.5rem',
            background: 'rgba(255, 255, 255, 0.02)',
            borderRadius: 'var(--radius-sm)',
            borderLeft: `3px solid ${RISK_COLORS[report.riskLevel]}`,
          }}>
            {report.summary}
          </div>

          {/* Recommendations */}
          <div style={{ fontSize: '0.62rem', textTransform: 'uppercase', letterSpacing: '1px', color: 'var(--text-dim)', marginBottom: '0.35rem' }}>
            AI Recommendations
          </div>
          {report.recommendations.map((rec, i) => (
            <div key={i} style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.4rem',
              padding: '0.3rem 0.25rem',
              fontSize: '0.72rem',
              color: 'var(--text-secondary)',
            }}>
              <ChevronRight size={12} style={{ marginTop: '1px', flexShrink: 0, color: RISK_COLORS[report.riskLevel] }} />
              <span>{rec}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
};

export default IncidentReport;
