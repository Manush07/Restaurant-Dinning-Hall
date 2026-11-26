/**
 * ============================================================================
 * Experiment 4: UpdateTracker.jsx (React.js JSX Component)
 * Clean functional component implementing Props & State.
 *
 * Course: Backend Programming (23CSEDE11) - 5th Semester
 * Student: 24BTRCN097
 * ============================================================================
 */

import React, { useState } from 'react';

/**
 * Child Component: Presentation of the update message.
 * Receives customerName, updateCount, customerId via Props.
 */
export function UpdateAcknowledgement({ customerName, updateCount, customerId, timestamp }) {
  if (!customerName || updateCount <= 0) {
    return null;
  }

  const timesLabel = updateCount === 1 ? '1 time' : `${updateCount} times`;

  return (
    <div className="react-update-card animate-slide-down">
      <div className="react-card-glow"></div>
      <div className="react-card-header">
        <span className="react-badge">
          <span className="react-dot"></span>
          Customer Record Updated
        </span>
        <span className="react-cust-tag">{customerId || 'RECORD'}</span>
        <span className="react-time">{timestamp || new Date().toLocaleTimeString()}</span>
      </div>
      <div className="react-card-body">
        <div className="react-icon-wrap">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </div>
        <div className="react-message-text">
          <p className="react-message-lead">
            Thank you, <strong className="react-highlight-name">{customerName}</strong>, 
            you have updated your record <strong className="react-highlight-count">{timesLabel}</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Parent Component: State Controller using useState.
 * State starts at 0, increments on update, and re-renders dynamically.
 */
export default function UpdateStatusTracker() {
  const [totalUpdates, setTotalUpdates] = useState(0);
  const [customerCounts, setCustomerCounts] = useState({});
  const [activeCustomer, setActiveCustomer] = useState(null);
  const [lastTimestamp, setLastTimestamp] = useState('');

  const handleUpdateClick = (customer) => {
    if (!customer || !customer.name) return;

    const id = customer.customerId;
    const name = customer.name;

    // Use backend-incremented count if available, otherwise increment local state
    const nextCount = typeof customer.updateCount === 'number' && customer.updateCount > 0
      ? customer.updateCount
      : (customerCounts[id] || 0) + 1;

    const currentTime = new Date().toLocaleTimeString();

    setCustomerCounts(prev => ({ ...prev, [id]: nextCount }));
    setTotalUpdates(prev => prev + 1);
    setActiveCustomer({ id, name, count: nextCount });
    setLastTimestamp(currentTime);

    return nextCount;
  };

  return (
    <div className="react-tracker-wrapper">
      <UpdateAcknowledgement
        customerName={activeCustomer ? activeCustomer.name : ''}
        updateCount={activeCustomer ? activeCustomer.count : 0}
        customerId={activeCustomer ? activeCustomer.id : ''}
        timestamp={lastTimestamp}
      />
    </div>
  );
}
