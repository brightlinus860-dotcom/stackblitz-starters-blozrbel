'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { formatNaira } from '@/lib/utils';
import { Gamepad2, Users, Plus } from 'lucide-react';

type Room = {
  id: string;
  name: string;
  stake_amount: number;
  max_players: number;
  status: string;
  creator_id: string;
  game_participants: { user_id: string; status: string }[];
};

export default function GameHubClient({ rooms, userId }: { rooms: Room[]; userId: string }) {
  const [showCreate, setShowCreate] = useState(false);
  const [roomName, setRoomName] = useState('Ludo Room');
  const [stakeAmount, setStakeAmount] = useState(100);
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    setError(null);

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setError('Not authenticated');
      setCreating(false);
      return;
    }

    const { data: room, error: roomError } = await supabase
      .from('game_rooms')
      .insert({
        creator_id: user.id,
        name: roomName,
        stake_amount: stakeAmount * 100,
        max_players: maxPlayers,
        status: 'waiting',
      })
      .select()
      .single();

    if (roomError) {
      setError(roomError.message);
      setCreating(false);
      return;
    }

    // Join as creator
    await supabase.from('game_participants').insert({
      room_id: room.id,
      user_id: user.id,
      status: 'joined',
    });

    setShowCreate(false);
    window.location.reload();
  };

  const handleJoin = async (roomId: string) => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from('game_participants').insert({
      room_id: roomId,
      user_id: user.id,
      status: 'joined',
    });

    if (!error) {
      window.location.reload();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Game Hub</h1>
          <p className="mt-1 text-sm text-gray-500">Play Ludo and win real money.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
        >
          <Plus className="h-4 w-4" /> Create Room
        </button>
      </div>

      {/* Rooms */}
      {rooms.length === 0 ? (
        <div className="py-12 text-center">
          <Gamepad2 className="mx-auto h-12 w-12 text-gray-300" />
          <p className="mt-3 text-sm text-gray-400">No active game rooms. Create one to start playing!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rooms.map((room) => {
            const playerCount = room.game_participants?.length ?? 0;
            const hasJoined = room.game_participants?.some((p) => p.user_id === userId);
            return (
              <div key={room.id} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">{room.name}</h3>
                    <div className="mt-1 flex items-center gap-3 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" /> {playerCount}/{room.max_players} players
                      </span>
                      <span>Stake: {formatNaira(room.stake_amount)}</span>
                    </div>
                  </div>
                  <div>
                    {hasJoined ? (
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                        Joined
                      </span>
                    ) : playerCount < room.max_players ? (
                      <button
                        onClick={() => handleJoin(room.id)}
                        className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700"
                      >
                        Join
                      </button>
                    ) : (
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-500">
                        Full
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreate(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-gray-900">Create Game Room</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Room Name</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Stake Amount (₦)</label>
                <input
                  type="number"
                  min={0}
                  value={stakeAmount}
                  onChange={(e) => setStakeAmount(parseInt(e.target.value) || 0)}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">Max Players</label>
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
                  className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/20"
                >
                  <option value={2}>2 Players</option>
                  <option value={3}>3 Players</option>
                  <option value={4}>4 Players</option>
                </select>
              </div>
              <div className="rounded-lg bg-green-50 p-3 text-sm">
                <p className="text-green-700">Total prize pool: <strong>{formatNaira(stakeAmount * 100 * maxPlayers)}</strong></p>
                <p className="mt-1 text-xs text-green-600">Winner takes all. Game logic is managed server-side.</p>
              </div>
            </div>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <div className="mt-4 flex gap-3">
              <button
                onClick={() => setShowCreate(false)}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={creating}
                className="flex-1 rounded-xl bg-green-600 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
              >
                {creating ? 'Creating…' : 'Create Room'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
