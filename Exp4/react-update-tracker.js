/**
 * ============================================================================
 * Experiment 4: React Logic File (Module 4 - React.js)
 * Implements State & Props for Dynamic Customer Update Notifications.
 *
 * Course: Backend Programming (23CSEDE11) - 5th Semester
 * Student: 24BTRCN097
 * ============================================================================
 */

(function () {
  'use strict';

  // Ensure React & ReactDOM are loaded
  if (typeof React === 'undefined' || typeof ReactDOM === 'undefined') {
    console.warn('[ReactTracker] Waiting for React and ReactDOM...');
    setTimeout(arguments.callee, 100);
    return;
  }

  const { useState, useEffect, createElement: h } = React;

  /**
   * --------------------------------------------------------------------------
   * COMPONENT 1: UpdateAcknowledgement (Props)
   * --------------------------------------------------------------------------
   * Receives customerName, updateCount, customerId, timestamp as read-only props.
   * State starts at 0: Does not render on Create (count = 0).
   * Renders dynamically on Update (1 time, 2 times, 3 times...).
   */
  function UpdateAcknowledgement({ customerName, updateCount, customerId, timestamp }) {
    if (!customerName || updateCount <= 0) {
      return null;
    }

    const timesLabel = updateCount === 1 ? '1 time' : `${updateCount} times`;

    return h(
      'div',
      { className: 'react-update-card animate-slide-down' },
      h('div', { className: 'react-card-glow' }),
      h(
        'div',
        { className: 'react-card-header' },
        h(
          'span',
          { className: 'react-badge' },
          h('span', { className: 'react-dot' }),
          'Customer Record Updated'
        ),
        h(
          'span',
          { className: 'react-cust-tag' },
          customerId || 'RECORD'
        ),
        h(
          'span',
          { className: 'react-time' },
          timestamp || new Date().toLocaleTimeString()
        )
      ),
      h(
        'div',
        { className: 'react-card-body' },
        h(
          'div',
          { className: 'react-icon-wrap' },
          h(
            'svg',
            { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2 },
            h('path', { d: 'M20 6L9 17l-5-5' })
          )
        ),
        h(
          'div',
          { className: 'react-message-text' },
          h(
            'p',
            { className: 'react-message-lead' },
            'Thank you, ',
            h('strong', { className: 'react-highlight-name' }, customerName),
            ', you have updated your record ',
            h('strong', { className: 'react-highlight-count' }, timesLabel),
            '.'
          )
        )
      )
    );
  }

  /**
   * --------------------------------------------------------------------------
   * COMPONENT 2: UpdateStatusTracker (State Controller)
   * --------------------------------------------------------------------------
   * Manages update count state and dispatches data to child via props.
   */
  function UpdateStatusTracker() {
    const [totalUpdates, setTotalUpdates] = useState(0);
    const [customerCounts, setCustomerCounts] = useState({});
    const [activeCustomer, setActiveCustomer] = useState(null);
    const [lastTimestamp, setLastTimestamp] = useState('');

    /**
     * Function called onClick of the Update button.
     * Accurately determines the next count (starts at 0 -> 1st update = 1, 2nd = 2, 3rd = 3).
     */
    const handleUpdateAction = (customerRecord) => {
      if (!customerRecord || !customerRecord.name) {
        console.warn('[ReactTracker] Invalid customer record provided to update handler.');
        return;
      }

      const id = customerRecord.customerId;
      const name = customerRecord.name;

      // Determine updated count:
      // If the backend already provided the freshly incremented updateCount, use it!
      // Otherwise increment existing React state count for this customer.
      let nextCount;
      if (typeof customerRecord.updateCount === 'number' && customerRecord.updateCount > 0) {
        nextCount = customerRecord.updateCount;
      } else {
        const previousCount = customerCounts[id] || 0;
        nextCount = previousCount + 1;
      }

      const timeStr = new Date().toLocaleTimeString();

      // Update React state
      setCustomerCounts(prev => ({
        ...prev,
        [id]: nextCount
      }));
      setTotalUpdates(prev => prev + 1);
      setActiveCustomer({
        id: id,
        name: name,
        count: nextCount
      });
      setLastTimestamp(timeStr);

      console.log(`[React State] Record ${id} (${name}) update count: ${nextCount}`);
      return nextCount;
    };

    // Reset handler for when the database is cleared before the demo
    const handleResetAll = () => {
      setTotalUpdates(0);
      setCustomerCounts({});
      setActiveCustomer(null);
      setLastTimestamp('');
      console.log('[React State] State reset to initial 0.');
    };

    // Expose handlers to global window scope so vanilla JS dashboard can trigger them
    useEffect(() => {
      window.__triggerReactUpdate = handleUpdateAction;
      window.__resetReactState = handleResetAll;
      window.__getReactCustomerCount = (id) => customerCounts[id] || 0;

      return () => {
        delete window.__triggerReactUpdate;
        delete window.__resetReactState;
        delete window.__getReactCustomerCount;
      };
    });

    return h(
      'div',
      { className: 'react-tracker-wrapper' },
      h(UpdateAcknowledgement, {
        customerName: activeCustomer ? activeCustomer.name : '',
        updateCount: activeCustomer ? activeCustomer.count : 0,
        customerId: activeCustomer ? activeCustomer.id : '',
        timestamp: lastTimestamp
      })
    );
  }

  /**
   * Mount React Component to DOM Root
   */
  function mountReactApp() {
    const mountNode = document.getElementById('react-update-root');
    if (!mountNode) {
      console.warn('[ReactTracker] #react-update-root element not found yet.');
      return;
    }

    if (ReactDOM.createRoot) {
      if (!window.__reactRootInstance) {
        window.__reactRootInstance = ReactDOM.createRoot(mountNode);
      }
      window.__reactRootInstance.render(h(UpdateStatusTracker));
    } else {
      ReactDOM.render(h(UpdateStatusTracker), mountNode);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountReactApp);
  } else {
    mountReactApp();
  }
})();
