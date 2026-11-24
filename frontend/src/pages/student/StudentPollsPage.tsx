import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Poll } from '../../types';
import { Vote, CheckCircle2 } from 'lucide-react';

export const StudentPollsPage: React.FC = () => {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedOptions, setSelectedOptions] = useState<{ [key: number]: number }>({});

  const fetchPolls = async () => {
    setLoading(true);
    try {
      const res = await api.get('/polls');
      setPolls(res.data.polls || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolls();
  }, []);

  const handleVote = async (pollId: number) => {
    const optId = selectedOptions[pollId];
    if (!optId) {
      alert('Please select an option before voting.');
      return;
    }

    try {
      await api.post(`/polls/${pollId}/vote`, { optionId: optId });
      alert('Vote submitted successfully!');
      fetchPolls();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to submit vote');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <Vote className="w-6 h-6 text-blue-600" /> Resident Voting Polls
        </h1>
        <p className="text-xs text-slate-500 font-medium">
          Have your say! Vote on hostel mess timings, facilities, rules and upcoming resident events
        </p>
      </div>

      <div className="space-y-6">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading active polls...</div>
        ) : polls.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border">No active polls.</div>
        ) : (
          polls.map((poll) => (
            <div key={poll.id} className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4 max-w-2xl">
              <div>
                <h2 className="text-lg font-black text-slate-900 mb-1">{poll.question}</h2>
                <span className="text-xs text-slate-400 font-semibold">{poll.totalVotes} Total Student Votes</span>
              </div>

              {poll.hasVoted ? (
                <div className="space-y-3 pt-2">
                  <div className="text-xs text-emerald-600 font-bold flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="w-4 h-4" /> You have submitted your vote on this poll.
                  </div>
                  {poll.options.map((opt) => (
                    <div key={opt.id} className="space-y-1 text-xs">
                      <div className="flex justify-between font-bold text-slate-800">
                        <span className={poll.userVotedOptionId === opt.id ? 'text-blue-600 font-black' : ''}>
                          {opt.option_text} {poll.userVotedOptionId === opt.id && '(Your Choice)'}
                        </span>
                        <span>{opt.votes} votes ({opt.percentage}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            poll.userVotedOptionId === opt.id ? 'bg-blue-600' : 'bg-slate-400'
                          }`}
                          style={{ width: `${opt.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3 pt-2 text-xs">
                  {poll.options.map((opt) => (
                    <label
                      key={opt.id}
                      className={`p-3 rounded-xl border flex items-center space-x-3 cursor-pointer transition ${
                        selectedOptions[poll.id] === opt.id
                          ? 'bg-blue-50 border-blue-500 text-blue-900 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`poll-${poll.id}`}
                        checked={selectedOptions[poll.id] === opt.id}
                        onChange={() => setSelectedOptions({ ...selectedOptions, [poll.id]: opt.id })}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span>{opt.option_text}</span>
                    </label>
                  ))}

                  <button
                    onClick={() => handleVote(poll.id)}
                    className="mt-3 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition"
                  >
                    Submit Vote
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
