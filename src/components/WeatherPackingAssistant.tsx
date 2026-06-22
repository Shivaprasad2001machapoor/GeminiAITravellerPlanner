import React from 'react';
import { CloudRain, Check, AlertCircle, Sparkles } from 'lucide-react';
import { Trip, PackingItem } from '../types';

interface WeatherPackingAssistantProps {
  trip: Trip;
  token: string;
  onTripUpdated: (updatedTrip: Trip) => void;
}

export function WeatherPackingAssistant({ trip, token, onTripUpdated }: WeatherPackingAssistantProps) {
  // Toggle the packing status inside trip database
  const handleToggleItem = async (itemId: string) => {
    const updatedPackingList = trip.packingList.map((item) => {
      if (item.id === itemId) {
        return { ...item, isPacked: !item.isPacked };
      }
      return item;
    });

    try {
      const response = await fetch(`/api/trips/${trip.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          packingList: updatedPackingList
        })
      });

      if (!response.ok) throw new Error("Could not update packing item status.");
      const updatedTrip = await response.json();
      onTripUpdated(updatedTrip);
    } catch (err) {
      console.error(err);
    }
  };

  // Group items by category
  const categories: Record<'Documents' | 'Clothing' | 'Gear' | 'Other', PackingItem[]> = {
    Documents: [],
    Clothing: [],
    Gear: [],
    Other: [],
  };

  if (trip.packingList) {
    trip.packingList.forEach((item) => {
      if (categories[item.category]) {
        categories[item.category].push(item);
      } else {
        categories.Other.push(item);
      }
    });
  }

  // Calculate packed percentage
  const totalItems = trip.packingList ? trip.packingList.length : 0;
  const packedItems = trip.packingList ? trip.packingList.filter(i => i.isPacked).length : 0;
  const progressPercent = totalItems > 0 ? Math.round((packedItems / totalItems) * 100) : 0;

  return (
    <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 border border-indigo-100">
            <CloudRain className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-1.5 leading-tight">
              Packing Assistant
            </h3>
            <p className="text-xs text-slate-400 font-medium">Custom climate-responsive checklist for {trip.destination}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 bg-indigo-50 border border-indigo-100 rounded-full px-2.5 py-1">
          <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
          <span className="text-[9px] font-extrabold text-indigo-700 font-sans tracking-wider">INTELLIGENT</span>
        </div>
      </div>

      {/* Progress tracker */}
      <div className="rounded-2xl bg-slate-50/50 p-5 border border-slate-100 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700">Luggage Packing Status</span>
          <span className="font-bold text-indigo-600">{packedItems}/{totalItems} items ({progressPercent}%)</span>
        </div>
        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
          <div 
            className="bg-emerald-600 h-full rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Lists of categorized checklist elements */}
      <div className="space-y-5">
        {(Object.keys(categories) as Array<keyof typeof categories>).map((catName) => {
          const list = categories[catName];
          if (list.length === 0) return null;

          return (
            <div key={catName} className="space-y-2.5">
              <h4 className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {catName === 'Documents' ? '🔑 Required Documents' : 
                 catName === 'Clothing' ? '👕 Climate Packing wear' : 
                 catName === 'Gear' ? '🎒 Adventure & Activity Gear' : '🧼 Toiletries & Other Essentials'}
              </h4>

              <div className="grid grid-cols-1 gap-2">
                {list.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleToggleItem(item.id)}
                    className={`flex items-center gap-3 rounded-2xl border p-3.5 cursor-pointer text-left transition-all ${
                      item.isPacked
                        ? 'border-emerald-100 bg-emerald-50/40 text-slate-400'
                        : 'border-slate-100 bg-slate-50/60 text-slate-800 hover:bg-slate-100 hover:border-slate-200'
                    }`}
                  >
                    <div className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition-all ${
                      item.isPacked
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white'
                    }`}>
                      {item.isPacked && <Check className="h-3 w-3 stroke-[3]" />}
                    </div>

                    <span className={`text-xs font-medium font-sans transition-colors ${
                      item.isPacked ? 'line-through text-slate-400' : 'text-slate-700'
                    }`}>
                      {item.item}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}

        {totalItems === 0 && (
          <p className="text-xs text-slate-400 italic p-4 text-center border border-dashed border-slate-100 rounded-2xl">
            Configuring luggage checklist...
          </p>
        )}
      </div>
    </div>
  );
}
