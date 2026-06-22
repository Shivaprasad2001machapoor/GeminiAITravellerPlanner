import React, { useState } from 'react';
import { CalendarRange, Plus, Trash2, Sparkles, Clock, AlertTriangle, ChevronDown, CheckCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Trip, Activity, ItineraryDay } from '../types';

interface ItineraryBoardProps {
  trip: Trip;
  token: string;
  onTripUpdated: (updatedTrip: Trip) => void;
}

export function ItineraryBoard({ trip, token, onTripUpdated }: ItineraryBoardProps) {
  const [activeDay, setActiveDay] = useState<number>(1);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newActivityTitle, setNewActivityTitle] = useState('');
  const [newActivityDesc, setNewActivityDesc] = useState('');
  const [newActivityTime, setNewActivityTime] = useState<'Morning' | 'Afternoon' | 'Evening'>('Afternoon');
  const [newActivityCost, setNewActivityCost] = useState('0');

  // AI Prompt variables
  const [aiInstruction, setAiInstruction] = useState('');
  const [aiRegenerating, setAiRegenerating] = useState(false);
  const [aiSuccessMessage, setAiSuccessMessage] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Filter current active day’s activities
  const activeDayObj = trip.itinerary.find(day => day.dayNumber === activeDay) || trip.itinerary[0];

  // Handler: Add customized activity in-line
  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newActivityTitle.trim()) return;

    const costValue = parseFloat(newActivityCost) || 0;
    const newActivity: Activity = {
      id: crypto.randomUUID(),
      title: newActivityTitle.trim(),
      description: newActivityDesc.trim() || 'Custom added traveler event',
      estimatedCostUSD: costValue,
      timeOfDay: newActivityTime
    };

    const updatedItinerary = trip.itinerary.map(day => {
      if (day.dayNumber === activeDay) {
        return {
          ...day,
          activities: [...day.activities, newActivity]
        };
      }
      return day;
    });

    // Recalculating ledger totals
    const updatedBudget = {
      ...trip.estimatedBudget,
      activities: trip.estimatedBudget.activities + costValue,
      total: trip.estimatedBudget.total + costValue
    };

    try {
      const response = await fetch(`/api/trips/${trip.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          itinerary: updatedItinerary,
          estimatedBudget: updatedBudget
        })
      });

      if (!response.ok) throw new Error("Could not save new activity to database.");
      const updatedTrip = await response.json();
      onTripUpdated(updatedTrip);

      // Clean inputs
      setNewActivityTitle('');
      setNewActivityDesc('');
      setNewActivityCost('0');
      setShowAddForm(false);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Handler: Delete activity
  const handleDeleteActivity = async (dayNumber: number, activityId: string) => {
    const dayObj = trip.itinerary.find(d => d.dayNumber === dayNumber);
    if (!dayObj) return;

    const activityToDelete = dayObj.activities.find(act => act.id === activityId);
    if (!activityToDelete) return;

    const costToSubtract = activityToDelete.estimatedCostUSD || 0;

    const updatedItinerary = trip.itinerary.map(day => {
      if (day.dayNumber === dayNumber) {
        return {
          ...day,
          activities: day.activities.filter(act => act.id !== activityId)
        };
      }
      return day;
    });

    const updatedBudget = {
      ...trip.estimatedBudget,
      activities: Math.max(0, trip.estimatedBudget.activities - costToSubtract),
      total: Math.max(0, trip.estimatedBudget.total - costToSubtract)
    };

    try {
      const response = await fetch(`/api/trips/${trip.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          itinerary: updatedItinerary,
          estimatedBudget: updatedBudget
        })
      });

      if (!response.ok) throw new Error("Could not delete activity from database.");
      const updatedTrip = await response.json();
      onTripUpdated(updatedTrip);
    } catch (err) {
      console.error(err);
    }
  };

  // Handler: Ask Gemini to regenerate a single day
  const handleRegenerateDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInstruction.trim()) return;

    setAiRegenerating(true);
    setAiError(null);
    setAiSuccessMessage(null);

    try {
      const response = await fetch(`/api/trips/${trip.id}/regenerate-day`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          dayNumber: activeDay,
          instruction: aiInstruction.trim()
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to communicate with the regeneration pipeline.");
      }

      onTripUpdated(data);
      setAiInstruction('');
      setAiSuccessMessage(`Successfully updated Day ${activeDay} with requested custom focus!`);
      setTimeout(() => setAiSuccessMessage(null), 4000);
    } catch (err: any) {
      setAiError(err.message || "AI was unable to regenerate. Please try simpler instructions.");
    } finally {
      setAiRegenerating(false);
    }
  };  return (
    <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm space-y-6">
      {/* Title */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 border border-indigo-100">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-1.5 leading-tight">
              Day Journal: {trip.destination}
            </h3>
            <p className="text-xs text-slate-400 font-medium">Navigate days, augment activities, and regenerate schedules</p>
          </div>
        </div>

        {/* Days Tab list */}
        <div className="flex flex-wrap gap-1 bg-slate-50 p-1.5 rounded-2xl border border-slate-100 max-w-full overflow-x-auto">
          {trip.itinerary.map(day => (
            <button
              key={day.dayNumber}
              onClick={() => {
                setActiveDay(day.dayNumber);
                setShowAddForm(false);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer transition-all ${
                activeDay === day.dayNumber
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-100'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              Day {day.dayNumber}
            </button>
          ))}
        </div>
      </div>

      {/* Active Day Activities rendering */}
      {activeDayObj ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Activities for Day {activeDay}
            </h4>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="flex items-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50 px-3.5 py-1.5 text-xs font-extrabold text-indigo-600 hover:bg-indigo-100/80 transition-all cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddForm ? "Cancel Add" : "Add Activity"}</span>
            </button>
          </div>

          {/* Add activity form */}
          <AnimatePresence>
            {showAddForm && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleAddActivity}
                className="overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/50 p-6 space-y-4"
              >
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Activity Title
                  </label>
                  <input
                    type="text"
                    value={newActivityTitle}
                    onChange={(e) => setNewActivityTitle(e.target.value)}
                    placeholder="e.g. Visit Louvre Museum or Sushi Tasting"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Brief Details
                  </label>
                  <input
                    type="text"
                    value={newActivityDesc}
                    onChange={(e) => setNewActivityDesc(e.target.value)}
                    placeholder="e.g. Take early metro, pre-book entry ticket"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Time of Day
                    </label>
                    <select
                      value={newActivityTime}
                      onChange={(e: any) => setNewActivityTime(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-800 focus:outline-none font-semibold appearance-none cursor-pointer"
                    >
                      <option value="Morning">⏰ Morning</option>
                      <option value="Afternoon">☀️ Afternoon</option>
                      <option value="Evening">🌙 Evening</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Est. Cost (USD)
                    </label>
                    <input
                      type="number"
                      value={newActivityCost}
                      onChange={(e) => setNewActivityCost(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-850 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-bold py-3 transition shadow-lg shadow-indigo-100 cursor-pointer"
                >
                  Confirm Activity Insertion
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Activities List */}
          <div className="relative border-l-2 border-slate-100 pl-5 py-2 space-y-4 font-sans">
            {activeDayObj.activities && activeDayObj.activities.length > 0 ? (
              activeDayObj.activities.map((act) => (
                <div 
                  key={act.id} 
                  className="group relative rounded-2xl border border-slate-100 bg-slate-50/40 p-4.5 transition-all hover:bg-slate-100/30 hover:border-slate-200"
                >
                  {/* Timeline dot */}
                  <div className="absolute -left-[28.5px] top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white border-2 border-indigo-400 shadow-sm group-hover:border-indigo-600 transition-colors" />

                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-800">
                          {act.title}
                        </span>
                        
                        {/* Period Tag */}
                        <span className={`inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[9px] font-extrabold tracking-wide uppercase border border-slate-200/60 ${
                          act.timeOfDay === 'Morning' ? 'text-blue-600 border-blue-100' : act.timeOfDay === 'Afternoon' ? 'text-amber-600 border-amber-100' : 'text-purple-600 border-purple-100'
                        }`}>
                          <Clock className="h-2.5 w-2.5" />
                          <span>{act.timeOfDay}</span>
                        </span>

                        {act.estimatedCostUSD > 0 && (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700 border border-emerald-100">
                            ${act.estimatedCostUSD}
                          </span>
                        )}
                      </div>
                      
                      <p className="text-xs text-slate-500 leading-relaxed font-sans">
                        {act.description}
                      </p>
                    </div>

                    <button
                      onClick={() => handleDeleteActivity(activeDay, act.id)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all rounded-lg cursor-pointer shrink-0"
                      title="Delete activity"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-400 border border-dashed border-slate-100 rounded-[2rem]">
                <AlertTriangle className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                <p className="text-xs font-bold text-slate-500">No plans allocated for Day {activeDay}.</p>
                <p className="text-[10px] text-slate-400 mt-1">Press "Add Activity" or state Gemini focus instructions below!</p>
              </div>
            )}
          </div>

          {/* AI Individual Day Regeneration widget */}
          <div className="mt-8 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h5 className="text-xs font-bold text-indigo-800 uppercase tracking-wider">
                💡 Ask Gemini to Customize Day {activeDay}
              </h5>
            </div>
            
            <p className="text-xs text-slate-500 font-medium leading-relaxed font-sans">
              Change the flavor of this specific day's activities. Just state your instructions (e.g., "focus strictly on vegetarian sushi places", "make it a cozy rain-day museum route", "only hiking events").
            </p>

            {aiSuccessMessage && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 p-3 text-xs font-semibold">
                <CheckCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{aiSuccessMessage}</span>
              </div>
            )}

            {aiError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 text-red-700 border border-red-100 p-3 text-xs font-semibold">
                <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            <form onSubmit={handleRegenerateDay} className="flex gap-2">
              <input
                type="text"
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                placeholder="Regenerate Day with a focus on..."
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 font-medium"
                disabled={aiRegenerating}
                required
              />
              <button
                type="submit"
                disabled={aiRegenerating}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-5 cursor-pointer disabled:bg-indigo-300 disabled:cursor-not-allowed shrink-0 flex items-center justify-center shadow-md shadow-indigo-100 transition-all font-sans"
              >
                {aiRegenerating ? (
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <span>Submit</span>
                )}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-400 italic font-medium p-4 text-center border border-dashed border-slate-100 rounded-2xl">Configure planning items or select saved trips first.</p>
      )}
    </div>
  );
}
