import React from 'react';
import { Building2, Star, DollarSign, Award } from 'lucide-react';
import { SuggestedHotel } from '../types';

interface SuggestedHotelsProps {
  hotels: SuggestedHotel[];
}

export function SuggestedHotels({ hotels }: SuggestedHotelsProps) {
  return (
    <div className="rounded-[2rem] border border-slate-100 bg-white p-8 shadow-sm font-sans text-slate-800">
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-xl bg-pink-50 p-2 text-pink-600 border border-pink-100">
          <Building2 className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-800">Curated Accommodations</h3>
          <p className="text-xs text-slate-400 font-medium">Gemini-suggested lodging recommendations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:grid-cols-1">
        {hotels && hotels.length > 0 ? (
          hotels.map((hotel, index) => (
            <div 
              key={index}
              className="group flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50/50 p-5 transition-all hover:bg-slate-100/30 hover:border-slate-200 hover:shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-800 transition-colors group-hover:text-indigo-600">
                    {hotel.name}
                  </h4>
                  <div className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 shrink-0 border border-amber-100">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    <span>{hotel.rating || '4.5/5'}</span>
                  </div>
                </div>
                
                <p className="mt-1.5 text-[11px] font-medium text-slate-500 flex items-center gap-1">
                  <Award className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{hotel.tier} Range</span>
                </p>
              </div>

              <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Est. Price / Night</span>
                <span className="text-sm font-black text-indigo-600">
                  ${hotel.estimatedCostNightUSD}
                </span>
              </div>
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400 italic p-4 text-center border border-dashed border-slate-100 rounded-2xl">
            No suggested accommodations found for this region.
          </p>
        )}
      </div>
    </div>
  );
}
