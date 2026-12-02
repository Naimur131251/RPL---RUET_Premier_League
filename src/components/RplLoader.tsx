"use client";

import React from "react";

export default function RplLoader() {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/90 backdrop-blur-sm">
      <div className="relative flex items-center justify-center w-80 h-60">
        {/* মাঝখানের লাল রঙের RPL টেক্সট (২য় ছবির স্টাইলে) */}
        <div className="z-10 flex items-center space-x-3 select-none">
          <span
            className="text-6xl font-black italic tracking-wider text-[#E50914]"
            style={{
              textShadow: "2px 2px 0px #ffffff, 4px 4px 10px rgba(0,0,0,0.15)",
              fontFamily: "'Arial Black', Impact, sans-serif",
            }}
          >
            R P L
          </span>
        </div>

        {/* অরবিটাল অ্যানিমেশন (১ম ছবির নিচের স্কেচের মতো) */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 320 220"
        >
          {/* ১ম কক্ষপথ (বাম ওপর থেকে ডান নিচে) */}
          <g transform="rotate(28 160 110)">
            <ellipse
              cx="160"
              cy="110"
              rx="135"
              ry="38"
              fill="none"
              stroke="#E50914"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              opacity="0.35"
            />
            {/* ক্রিকেট বল */}
            <g>
              <animateMotion
                dur="2.5s"
                repeatCount="indefinite"
                path="M 25,110 A 135,38 0 1,1 295,110 A 135,38 0 1,1 25,110"
              />
              {/* লাল ক্রিকেট বলের ডিজাইন */}
              <circle
                cx="0"
                cy="0"
                r="9"
                fill="#B91C1C"
                stroke="#7F1D1D"
                strokeWidth="1"
              />
              <path
                d="M -6,-5 Q 0,0 -6,5 M 6,-5 Q 0,0 6,5"
                fill="none"
                stroke="#FCA5A5"
                strokeWidth="1.2"
                strokeDasharray="2 1"
              />
            </g>
          </g>

          {/* ২য় কক্ষপথ (বাম নিচ থেকে ডান ওপরে) */}
          <g transform="rotate(-28 160 110)">
            <ellipse
              cx="160"
              cy="110"
              rx="135"
              ry="38"
              fill="none"
              stroke="#1F2937"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              opacity="0.3"
            />
            {/* ফুটবল */}
            <g>
              <animateMotion
                dur="2.4s"
                begin="-1.2s"
                repeatCount="indefinite"
                path="M 25,110 A 135,38 0 1,1 295,110 A 135,38 0 1,1 25,110"
              />
              {/* সাদা-কালো ফুটবলের ডিজাইন */}
              <circle
                cx="0"
                cy="0"
                r="10"
                fill="#FFFFFF"
                stroke="#111827"
                strokeWidth="1.5"
              />
              <polygon points="0,-4 4,-1 2,4 -2,4 -4,-1" fill="#111827" />
              <line
                x1="0"
                y1="-4"
                x2="0"
                y2="-10"
                stroke="#111827"
                strokeWidth="1"
              />
              <line
                x1="4"
                y1="-1"
                x2="9"
                y2="-3"
                stroke="#111827"
                strokeWidth="1"
              />
              <line
                x1="2"
                y1="4"
                x2="6"
                y2="8"
                stroke="#111827"
                strokeWidth="1"
              />
              <line
                x1="-2"
                y1="4"
                x2="-6"
                y2="8"
                stroke="#111827"
                strokeWidth="1"
              />
              <line
                x1="-4"
                y1="-1"
                x2="-9"
                y2="-3"
                stroke="#111827"
                strokeWidth="1"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* নিচের লোডিং টেক্সট */}
      <p className="mt-2 text-sm font-semibold tracking-widest text-gray-600 uppercase animate-pulse">
        Loading RPL...
      </p>
    </div>
  );
}
