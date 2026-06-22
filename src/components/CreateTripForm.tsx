import React, { useState } from 'react';
import { Compass, Calendar, CreditCard, Heart, PlaneTakeoff, Info, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

interface CreateTripFormProps {
  token: string;
  onTripGenerated: () => void;
}

const POPULAR_INTERESTS = [
  { id: 'Food & Culinary', label: '🍲 Food & Culinary' },
  { id: 'Culture & History', label: '🏛️ Culture & History' },
  { id: 'Adventure & Outdoors', label: '🧗 Adventure & Outdoors' },
  { id: 'Shopping & Fashion', label: '🛍️ Shopping & Fashion' },
  { id: 'Nature & Wildlife', label: '🌿 Nature & Wildlife' },
  { id: 'Relaxation & Wellness', label: '🧘 Relaxation & Wellness' },
  { id: 'Nightlife & Music', label: '🎸 Nightlife & Music' },
  { id: 'Family & Attractions', label: '🎡 Family & Attractions' },
];

export function CreateTripForm({ token, onTripGenerated }: CreateTripFormProps) {
  const [destination, setDestination] = useState('');
  const [durationDays, setDurationDays] = useState('5');
  const [budgetTier, setBudgetTier] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generationPhase, setGenerationPhase] = useState(0);

  const toggleInterest = (id: string) => {
    if (selectedInterests.includes(id)) {
      setSelectedInterests(selectedInterests.filter(item => item !== id));
    } else {
      setSelectedInterests([...selectedInterests, id]);
    }
  };

  const startSimulatedProgress = () => {
    setGenerationPhase(1); // Starting pipeline
    const t1 = setTimeout(() => setGenerationPhase(2), 2200); // Curating days
    const t2 = setTimeout(() => setGenerationPhase(3), 4500); // Assembling ledger and packing lists
    const t3 = setTimeout(() => setGenerationPhase(4), 7000); // Final verification
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim()) {
      setError("Please specify a travel destination first.");
      return;
    }

    const days = parseInt(durationDays);
    if (isNaN(days) || days < 1 || days > 14) {
      setError("Please select a trip duration between 1 and 14 days.");
      return;
    }

    setLoading(true);
    setError(null);
    const stopProgressSimulation = startSimulatedProgress();

    try {
      const response = await fetch('/api/trips', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          destination: destination.trim(),
          durationDays: days,
          budgetTier,
          interests: selectedInterests
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Something went wrong in the AI pipeline.");
      }

      setDestination('');
      setSelectedInterests([]);
      onTripGenerated();
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred while communicating with Gemini.");
    } finally {
      setLoading(false);
      setGenerationPhase(0);
      stopProgressSimulation();
    }
  };

  return (
    <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 border border-indigo-100">
          <Compass className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 leading-tight">Configure Trip</h2>
          <p className="text-[11px] text-slate-400 mt-0.5">Parameters for your climate-aware itinerary board</p>
        </div>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50 p-4 text-xs text-red-600">
          <AlertCircle className="h-4.5 w-4.5 shrink-0 text-red-500" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
          <div className="relative mb-6 h-16 w-16">
            <div className="absolute inset-0 rounded-full border-4 border-indigo-50" />
            <div className="absolute inset-0 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin" />
            <PlaneTakeoff className="absolute top-1/2 left-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 text-indigo-600 animate-pulse" />
          </div>

          <h3 className="text-lg font-bold text-slate-800 mb-2">Assembling Trip Intelligence</h3>
          
          <div className="w-full max-w-xs bg-slate-100 rounded-full h-1.5 overflow-hidden mb-4">
            <motion.div 
              className="bg-indigo-600 h-full rounded-full"
              initial={{ width: "10%" }}
              animate={{ 
                width: generationPhase === 1 ? "30%" : 
                       generationPhase === 2 ? "60%" : 
                       generationPhase === 3 ? "85%" : 
                       generationPhase === 4 ? "98%" : "10%" 
              }}
              transition={{ duration: 1 }}
            />
          </div>

          <p className="text-xs font-mono text-indigo-600 font-bold uppercase tracking-wider min-h-[1.5rem]">
            {generationPhase === 1 && "Connecting with Google Gemini APIs..."}
            {generationPhase === 2 && "Curating detailed day-by-day sightseeing..."}
            {generationPhase === 3 && "Assembling climate checklists & cost ledgers..."}
            {generationPhase === 4 && "Completing high-fidelity recommendations..."}
          </p>
          <p className="mt-2 text-[10px] text-slate-400">Excellent journeys are worth compiling.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Destination */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Destination
            </label>
            <div className="relative">
              <Compass className="absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="e.g. Kyoto, Japan or Paris, France"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium"
                required
              />
            </div>
          </div>

          {/* Grid of Duration and Budget */}
          <div className="grid grid-cols-2 gap-4">
            {/* Days */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Trip Duration
              </label>
              <div className="relative">
                <Calendar className="absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
                <select
                  value={durationDays}
                  onChange={(e) => setDurationDays(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-800 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium appearance-none cursor-pointer"
                >
                  <option value="1">1 Day</option>
                  <option value="3">3 Days</option>
                  <option value="5">5 Days</option>
                  <option value="7">7 Days</option>
                  <option value="10">10 Days</option>
                  <option value="14">14 Days</option>
                </select>
              </div>
            </div>

            {/* Budget */}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Budget Range
              </label>
              <div className="relative">
                <CreditCard className="absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" />
                <select
                  value={budgetTier}
                  onChange={(e) => setBudgetTier(e.target.value as any)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-11 pr-4 text-sm text-slate-800 focus:bg-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium appearance-none cursor-pointer"
                >
                  <option value="Low">Low Budget</option>
                  <option value="Medium">Medium Budget</option>
                  <option value="High">Premium Luxury</option>
                </select>
              </div>
            </div>
          </div>

          {/* Interests */}
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">
              Primary Interests
            </label>
            <div className="flex flex-wrap gap-2">
              {POPULAR_INTERESTS.map((int) => {
                const active = selectedInterests.includes(int.id);
                return (
                  <button
                    key={int.id}
                    type="button"
                    onClick={() => toggleInterest(int.id)}
                    className={`px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer text-left border ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-100'
                        : 'bg-slate-50 text-slate-500 border-slate-100 hover:bg-slate-100/60 hover:text-slate-700'
                    }`}
                  >
                    <span>{int.label.split(' ').slice(1).join(' ')}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 py-4 text-sm font-bold text-white shadow-xl shadow-indigo-100 transition-all cursor-pointer mt-4"
          >
            <PlaneTakeoff className="h-4.5 w-4.5" />
            <span>Generate New Plan</span>
          </button>
        </form>
      )}
    </div>
  );
}
