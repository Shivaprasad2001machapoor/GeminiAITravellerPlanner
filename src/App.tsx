import React, { useState, useEffect } from 'react';
import { Plane, Compass, Sparkles, LogOut, Trash2, Calendar, CreditCard, ChevronRight, AlertCircle, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AuthScreen } from './components/AuthScreen';
import { CreateTripForm } from './components/CreateTripForm';
import { FinancialCostLedger } from './components/FinancialCostLedger';
import { SuggestedHotels } from './components/SuggestedHotels';
import { ItineraryBoard } from './components/ItineraryBoard';
import { WeatherPackingAssistant } from './components/WeatherPackingAssistant';
import { Trip } from './types';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Read stored auth session on startup
  useEffect(() => {
    const savedToken = localStorage.getItem('trao_token');
    const savedEmail = localStorage.getItem('trao_email');
    if (savedToken && savedEmail) {
      setToken(savedToken);
      setUserEmail(savedEmail);
      fetchSavedTrips(savedToken);
    } else {
      setLoading(false);
    }
  }, []);

  // Fetch trips for authenticated user
  const fetchSavedTrips = async (authToken: string) => {
    setError(null);
    try {
      const response = await fetch('/api/trips', {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setTrips(data);
        if (data.length > 0 && !selectedTripId) {
          setSelectedTripId(data[0].id);
        }
      } else {
        // Token might be bad or expired
        if (response.status === 403 || response.status === 401) {
          handleSignOut();
        } else {
          setError("Failed to fetch user travel plans.");
        }
      }
    } catch (err) {
      setError("An error occurred while connecting to the database server.");
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSuccess = (newToken: string, email: string) => {
    localStorage.setItem('trao_token', newToken);
    localStorage.setItem('trao_email', email);
    setToken(newToken);
    setUserEmail(email);
    setLoading(true);
    fetchSavedTrips(newToken);
  };

  const handleSignOut = () => {
    localStorage.removeItem('trao_token');
    localStorage.removeItem('trao_email');
    setToken(null);
    setUserEmail(null);
    setTrips([]);
    setSelectedTripId(null);
  };

  // Handler: Delete saved itinerary
  const handleDeleteTrip = async (e: React.MouseEvent, tripId: string) => {
    e.stopPropagation();
    if (!token) return;

    try {
      const response = await fetch(`/api/trips/${tripId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        setTrips(trips.filter(t => t.id !== tripId));
        if (selectedTripId === tripId) {
          const remaining = trips.filter(t => t.id !== tripId);
          setSelectedTripId(remaining.length > 0 ? remaining[0].id : null);
        }
      } else {
        setError("Unable to delete selected itinerary.");
      }
    } catch (err) {
      setError("Network error failed to remove travel item.");
    }
  };

  // Callback to update current trip states dynamically
  const handleTripUpdated = (updatedTrip: Trip) => {
    setTrips(trips.map(t => t.id === updatedTrip.id ? updatedTrip : t));
  };

  // Find currently selected trip metrics
  const selectedTrip = trips.find(t => t.id === selectedTripId);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9FBFC] text-slate-800">
        <div className="text-center space-y-4">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">Synchronizing traveler vault...</p>
        </div>
      </div>
    );
  }

  // Not logged in -> Render authentication screen
  if (!token) {
    return (
      <div className="min-h-screen bg-[#F9FBFC] text-slate-800 selection:bg-indigo-100 selection:text-indigo-900">
        <AuthScreen onAuthSuccess={handleAuthSuccess} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9FBFC] font-sans text-slate-800 selection:bg-indigo-100 selection:text-indigo-900">
      {/* Navigation Header */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-100">
              <Plane className="h-5.5 w-5.5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-800 flex items-center gap-1.5">
                Trao AI
              </span>
              <span className="text-[10px] text-slate-400 font-mono tracking-widest block font-bold uppercase">Travel Planner</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-1.5 sm:flex">
              <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-semibold text-slate-600 font-mono">{userEmail}</span>
            </div>

            <button
              onClick={handleSignOut}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer shadow-sm transition-all"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT AREA: Parameters & Plans List (Grid 4) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Create form */}
            <CreateTripForm 
              token={token} 
              onTripGenerated={() => fetchSavedTrips(token)} 
            />

            {/* Saved Plans Lists */}
            <div className="rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 font-sans">
                Saved Itineraries ({trips.length})
              </h3>

              {error && (
                <div className="mb-4 flex items-center gap-1.5 rounded-xl border border-red-100 bg-red-50 p-3 text-xs text-red-600">
                  <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                {trips.length > 0 ? (
                  trips.map((trip) => {
                    const active = trip.id === selectedTripId;
                    return (
                      <div
                        key={trip.id}
                        onClick={() => setSelectedTripId(trip.id)}
                        className={`group relative flex items-center justify-between rounded-2xl border px-4 py-3.5 cursor-pointer transition-all ${
                          active
                            ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 shadow-sm'
                            : 'border-slate-100 bg-slate-50/50 text-slate-600 hover:border-indigo-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="space-y-1 pr-6">
                          <p className={`text-sm font-bold leading-none ${active ? 'text-indigo-950 font-semibold' : 'text-slate-800'}`}>{trip.destination}</p>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 font-sans">
                            <span className="flex items-center gap-0.5">
                              <Calendar className="h-3 w-3" />
                              {trip.durationDays} Days
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 font-semibold text-indigo-600">
                              <CreditCard className="h-3 w-3" />
                              {trip.budgetTier}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => handleDeleteTrip(e, trip.id)}
                            className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-slate-100 cursor-pointer transition shrink-0"
                            title="Delete itinerary"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <ChevronRight className={`h-4 w-4 transition-transform ${
                            active ? 'text-indigo-600 translate-x-1' : 'text-slate-400'
                          }`} />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
                    <Compass className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <p className="text-xs font-semibold text-slate-500">No planned trips found</p>
                    <p className="text-[10px] text-slate-400 mt-1">Configure your destination above to build your first intelligence board.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT AREA: Full Display Details (Grid 8) */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {selectedTrip ? (
                <motion.div
                  key={selectedTrip.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.4 }}
                  className="space-y-8"
                >
                  {/* Costs ledger & Suggested Stays details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    <FinancialCostLedger 
                      budget={selectedTrip.estimatedBudget} 
                      budgetTier={selectedTrip.budgetTier} 
                    />
                    <SuggestedHotels 
                      hotels={selectedTrip.hotels || []} 
                    />
                  </div>

                  {/* Day-by-Day timeline list */}
                  <ItineraryBoard 
                    trip={selectedTrip} 
                    token={token} 
                    onTripUpdated={handleTripUpdated} 
                  />

                  {/* Weather-Aware Packing assistant checkboard */}
                  <WeatherPackingAssistant 
                    trip={selectedTrip} 
                    token={token} 
                    onTripUpdated={handleTripUpdated} 
                  />
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center rounded-[2.5rem] border border-dashed border-slate-200 bg-white py-24 px-6 text-center select-none shadow-sm"
                >
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 border border-slate-100 text-indigo-600 shadow-sm">
                    <Sparkles className="h-8 w-8" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-800 mb-2">Configure Your Dream Destination</h3>
                  <p className="max-w-md text-sm text-slate-500 leading-relaxed">
                    Simply fill out the parameter requirements on the left form panel. 
                    Gemini AI will instantly assemble a complete tailored itinerary, calculate realistic financial budgets, fetch local hotel rankings, and pack climate-aware garments for you.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
        </div>
      </main>
    </div>
  );
}
