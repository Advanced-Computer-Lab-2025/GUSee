import React, { useEffect, useState } from 'react';
import './VendorBoothPollPage.css';
import { API_BASE, getSessionId } from '../services/api';

const VendorBoothPollPage = () => {
  const [poll, setPoll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [votingOptionId, setVotingOptionId] = useState(null);

  const loadActivePoll = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const sessionId = getSessionId();
      const res = await fetch(`${API_BASE}/vendor-booth-polls?status=active`, {
        method: 'GET',
        headers: {
          'session-id': sessionId || ''
        }
      });

      const data = await res.json();
      if (!data.success) {
        setPoll(null);
        setMessage({
          type: 'error',
          text: data.message || 'Failed to load poll'
        });
        return;
      }

      const polls = data.polls || [];
      if (polls.length === 0) {
        setPoll(null);
        setMessage({
          type: 'error',
          text: 'There is no active vendor booth poll at the moment.'
        });
        return;
      }

      // Show the most recently created active poll
      setPoll(polls[0]);
    } catch (err) {
      console.error('loadActivePoll error', err);
      setPoll(null);
      setMessage({
        type: 'error',
        text: 'Server error while loading poll'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivePoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVote = async (optionId) => {
    if (!poll || !optionId) return;

    setVotingOptionId(optionId);
    setMessage(null);

    try {
      const sessionId = getSessionId();
      const res = await fetch(`${API_BASE}/vendor-booth-polls/${poll._id}/vote`, {
        method: 'POST',
        headers: {
          'session-id': sessionId || '',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ optionId })
      });

      const data = await res.json();
    if (data.success) {
  // Vote saved
  setPoll(data.poll);
  setMessage({
    type: "success",
    text: "Thank you! Your vote has been recorded."
  });

} else {
  // Backend prevents double voting
  if (data.message?.toLowerCase().includes("already voted")) {
    setMessage({
      type: "error",
      text: "You already voted in this poll."
    });

    // CLIENT-SIDE LOCK
    setPoll({
      ...poll,
      userHasVoted: true
    });
  } else {
    setMessage({
      type: "error",
      text: data.message || "Could not submit your vote."
    });
  }
}

    } catch (err) {
      console.error('voteVendorBoothPoll error', err);
      setMessage({
        type: 'error',
        text: 'Server error while submitting vote'
      });
    } finally {
      setVotingOptionId(null);
    }
  };

  if (loading) {
    return (
      <div className="poll-page">
        <h2>Vendor Booth Poll</h2>
        <p>Loading poll...</p>
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="poll-page">
        <h2>Vendor Booth Poll</h2>
        {message && <div className={`msg ${message.type}`}>{message.text}</div>}
      </div>
    );
  }

  const alreadyClosed =
    poll.status === 'closed' ||
    (poll.startDate && new Date(poll.startDate) > new Date()) ||
    (poll.endDate && new Date(poll.endDate) < new Date());

  return (
    <div className="poll-page">
      <h2>{poll.title || 'Vendor Booth Poll'}</h2>
      {poll.description && <p>{poll.description}</p>}
      <p>
        Vote for the vendor you would like to see setting up a booth on the
        platform.
      </p>

      {message && (
        <div className={`msg ${message.type}`}>
          {message.text}
        </div>
      )}

      {alreadyClosed && (
        <div className="msg error">
          This poll is not active right now.
        </div>
      )}

      <div className="options">
        {(poll.options || []).map((opt) => (
          <div key={opt._id} className="option-card">
            {opt.logo && (
              <img
                src={opt.logo}
                alt={opt.companyName || 'Vendor logo'}
              />
            )}
            <div className="option-info">
              <h4>{opt.companyName || 'Vendor option'}</h4>
              {opt.note && <p className="note">{opt.note}</p>}
              <p className="votes">Votes: {opt.votes || 0}</p>
            </div>
            <div className="action">
              <button
                type="button"
                onClick={() => handleVote(opt._id)}
                disabled={alreadyClosed || !!votingOptionId}
              >
                {votingOptionId === opt._id ? 'Submitting...' : 'Vote'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VendorBoothPollPage;
