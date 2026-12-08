import React from 'react';
import { Plus } from 'lucide-react';

interface FABProps {
  onClick: () => void;
  icon?: React.ReactNode;
}

export function FloatingActionButton({ onClick, icon }: FABProps) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-[100px] right-5 w-[56px] h-[56px] bg-blue-600 text-white rounded-[20px] flex items-center justify-center shadow-[0_8px_24px_rgba(37,99,235,0.4)] hover:bg-blue-700 active:scale-95 transition-all z-40"
    >
      {icon || <Plus size={28} />}
    </button>
  );
}
