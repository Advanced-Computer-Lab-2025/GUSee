import React, { useState, useEffect } from 'react';

const API_ROOT = (import.meta?.env?.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");
const sessionId = localStorage.getItem("sessionId") || "";

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Session ${sessionId}`,
  "x-session-id": sessionId,
  "session-id": sessionId,
};

const VendorPollCard = ({ poll, onVoteSuccess, compact = false }) => {
  const [pollDetails, setPollDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [voting, setVoting] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [results, setResults] = useState(null);

  useEffect(() => {
    if (poll) {
      fetchPollDetails();
    }
  }, [poll]);

  const fetchPollDetails = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_ROOT}/api/polls/${poll._id}`, {
        headers: authHeaders,
        credentials: 'include'
      });
      const data = await res.json();
      setPollDetails(data);
    } catch (err) {
      console.error('Failed to fetch poll details:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchResults = async () => {
    try {
      const res = await fetch(`${API_ROOT}/api/polls/${poll._id}/results`, {
        headers: authHeaders,
        credentials: 'include'
      });
      const data = await res.json();
      setResults(data);
    } catch (err) {
      console.error('Failed to fetch results:', err);
    }
  };

  const handleVote = async (vendorId) => {
    if (!pollDetails?.canVote) {
      alert('You cannot vote at this time');
      return;
    }

    if (window.confirm('Cast your vote for this vendor?')) {
      try {
        setVoting(true);
        const res = await fetch(`${API_ROOT}/api/polls/vote`, {
          method: 'POST',
          headers: authHeaders,
          credentials: 'include',
          body: JSON.stringify({
            pollId: poll._id,
            vendorId
          })
        });

        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.message || 'Failed to vote');
        }

        alert('Vote recorded successfully! 🎉');
        await fetchPollDetails();
        onVoteSuccess?.();
      } catch (err) {
        alert(err.message || 'Failed to vote');
      } finally {
        setVoting(false);
      }
    }
  };

  const handleViewResults = async () => {
    if (!showResults) {
      await fetchResults();
    }
    setShowResults(!showResults);
  };

  const isExpired = new Date(poll.endDate) < new Date();
  const daysLeft = Math.ceil((new Date(poll.endDate) - new Date()) / (1000 * 60 * 60 * 24));

  if (compact) {
    return (
      <div style={{
        background: "#fff",
        border: "1px solid #E5E7EB",
        borderRadius: 12,
        padding: 16,
        cursor: "pointer",
        transition: "all 0.2s"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <h4 style={{ margin: "0 0 4px 0", fontSize: 14, fontWeight: "700", color: "#111827" }}>
              {poll.title}
            </h4>
            <div style={{ fontSize: 12, color: "#6B7280" }}>
              {poll.totalVotes} votes • {isExpired ? 'Ended' : `${daysLeft} days left`}
            </div>
          </div>
          <div style={{
            padding: "4px 8px",
            borderRadius: 6,
            background: isExpired ? "#FEE2E2" : "#DCFCE7",
            color: isExpired ? "#991B1B" : "#166534",
            fontSize: 11,
            fontWeight: "600"
          }}>
            {isExpired ? 'Closed' : 'Active'}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{
        background: "#fff",
        border: "1px solid #E5E7EB",
        borderRadius: 16,
        padding: 24,
        textAlign: "center"
      }}>
        <div style={{
          width: 32,
          height: 32,
          border: "3px solid #F3F4F6",
          borderTop: "3px solid #667eea",
          borderRadius: "50%",
          animation: "spin 1s linear infinite",
          margin: "0 auto 12px auto"
        }}></div>
        Loading poll...
      </div>
    );
  }

  if (!pollDetails) return null;

  return (
    <div style={{
      background: "#fff",
      border: "1px solid #E5E7EB",
      borderRadius: 16,
      overflow: "hidden",
      boxShadow: "0 4px 12px rgba(0,0,0,0.05)"
    }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
        padding: 24,
        color: "#fff"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: "0 0 8px 0", fontSize: 24, fontWeight: "800" }}>
              {poll.title}
            </h3>
            <p style={{ margin: 0, fontSize: 14, opacity: 0.9 }}>
              {poll.description}
            </p>
          </div>
          <div style={{
            padding: "6px 12px",
            borderRadius: 8,
            background: "rgba(255,255,255,0.2)",
            fontSize: 12,
            fontWeight: "600"
          }}>
            {isExpired ? '🔒 Closed' : '✅ Active'}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "flex", gap: 20, fontSize: 14 }}>
          <div>
            <span style={{ opacity: 0.8 }}>Total Votes:</span>{' '}
            <span style={{ fontWeight: "700" }}>{poll.totalVotes}</span>
          </div>
          <div>
            <span style={{ opacity: 0.8 }}>Your Votes:</span>{' '}
            <span style={{ fontWeight: "700" }}>{pollDetails.userVoteCount}/{poll.maxVotesPerUser}</span>
          </div>
          {!isExpired && (
            <div>
              <span style={{ opacity: 0.8 }}>⏰</span>{' '}
              <span style={{ fontWeight: "700" }}>{daysLeft} days left</span>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: 24 }}>
        {/* User Status */}
        {pollDetails.userHasVoted && (
          <div style={{
            background: "#EFF6FF",
            border: "1px solid #DBEAFE",
            borderRadius: 12,
            padding: 16,
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            gap: 12
          }}>
            <div style={{ fontSize: 32 }}>✅</div>
            <div>
              <div style={{ fontWeight: "600", color: "#1E40AF", marginBottom: 4 }}>
                You've voted!
              </div>
              <div style={{ fontSize: 13, color: "#60A5FA" }}>
                {pollDetails.canVote
                  ? `You can vote for ${poll.maxVotesPerUser - pollDetails.userVoteCount} more vendor${poll.maxVotesPerUser - pollDetails.userVoteCount !== 1 ? 's' : ''}`
                  : 'You have used all your votes'}
              </div>
            </div>
          </div>
        )}

        {/* Vendors */}
        <div style={{ marginBottom: 20 }}>
          <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#111827" }}>
            🏢 Vendors
          </h4>
          <div style={{ display: "grid", gap: 12 }}>
            {pollDetails.poll.vendors.map((vendor) => {
              const hasVoted = pollDetails.userVotes.includes(vendor.vendorId);
              
              return (
                <div
                  key={vendor.vendorId}
                  style={{
                    background: hasVoted ? "#F0FDF4" : "#F9FAFB",
                    border: `2px solid ${hasVoted ? "#86EFAC" : "#E5E7EB"}`,
                    borderRadius: 12,
                    padding: 16,
                    transition: "all 0.2s"
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <h5 style={{ margin: 0, fontSize: 16, fontWeight: "700", color: "#111827" }}>
                          {vendor.companyName}
                        </h5>
                        {hasVoted && (
                          <span style={{
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: "#DCFCE7",
                            color: "#166534",
                            fontSize: 11,
                            fontWeight: "600"
                          }}>
                            ✓ Voted
                          </span>
                        )}
                      </div>
                      {vendor.description && (
                        <p style={{ margin: "0 0 8px 0", fontSize: 13, color: "#6B7280" }}>
                          {vendor.description}
                        </p>
                      )}
                      <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                        {vendor.votes} vote{vendor.votes !== 1 ? 's' : ''}
                      </div>
                    </div>
                    
                    {!isExpired && pollDetails.canVote && !hasVoted && (
                      <button
                        onClick={() => handleVote(vendor.vendorId)}
                        disabled={voting}
                        style={{
                          padding: "8px 16px",
                          borderRadius: 8,
                          border: "none",
                          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                          color: "#fff",
                          fontSize: 13,
                          fontWeight: "600",
                          cursor: voting ? "not-allowed" : "pointer",
                          opacity: voting ? 0.7 : 1,
                          boxShadow: "0 2px 8px rgba(102, 126, 234, 0.3)"
                        }}
                      >
                        {voting ? "Voting..." : "Vote"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* View Results Button */}
        <button
          onClick={handleViewResults}
          style={{
            width: "100%",
            padding: "12px 16px",
            borderRadius: 10,
            border: "1px solid #D1D5DB",
            background: "#fff",
            color: "#374151",
            fontWeight: "600",
            fontSize: "14px",
            cursor: "pointer",
            transition: "all 0.2s"
          }}
          onMouseEnter={(e) => {
            e.target.style.background = "#F9FAFB";
            e.target.style.borderColor = "#9CA3AF";
          }}
          onMouseLeave={(e) => {
            e.target.style.background = "#fff";
            e.target.style.borderColor = "#D1D5DB";
          }}
        >
          📊 {showResults ? "Hide" : "View"} Results
        </button>

        {/* Results */}
        {showResults && results && (
          <div style={{ marginTop: 20 }}>
            <h4 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: "700", color: "#111827" }}>
              📊 Poll Results
            </h4>
            <div style={{ display: "grid", gap: 12 }}>
              {results.results.map((result, index) => (
                <div
                  key={result.vendorId}
                  style={{
                    background: "#F9FAFB",
                    border: "1px solid #E5E7EB",
                    borderRadius: 10,
                    padding: 16
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        background: index === 0 ? "#FCD34D" : index === 1 ? "#D1D5DB" : index === 2 ? "#F97316" : "#F3F4F6",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                        fontWeight: "700"
                      }}>
                        {index + 1}
                      </span>
                      <span style={{ fontWeight: "600", color: "#111827" }}>
                        {result.companyName}
                      </span>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 16, fontWeight: "700", color: "#667eea" }}>
                        {result.votes} votes
                      </div>
                      <div style={{ fontSize: 12, color: "#9CA3AF" }}>
                        {result.percentage}%
                      </div>
                    </div>
                  </div>
                  
                  {/* Progress Bar */}
                  <div style={{
                    width: "100%",
                    height: 8,
                    background: "#E5E7EB",
                    borderRadius: 4,
                    overflow: "hidden"
                  }}>
                    <div style={{
                      width: `${result.percentage}%`,
                      height: "100%",
                      background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      transition: "width 0.3s ease"
                    }}></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Poll Info */}
        <div style={{
          marginTop: 20,
          padding: 16,
          background: "#F9FAFB",
          borderRadius: 10,
          fontSize: 13,
          color: "#6B7280"
        }}>
          <div style={{ marginBottom: 8 }}>
            <strong>Started:</strong> {new Date(poll.startDate).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </div>
          <div>
            <strong>Ends:</strong> {new Date(poll.endDate).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            })}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default VendorPollCard;
