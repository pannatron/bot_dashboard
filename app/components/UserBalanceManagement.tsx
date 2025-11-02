'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

interface User {
  _id: string;
  username: string;
  email: string;
  name?: string;
  balance?: number;
  isAdmin: boolean;
  createdAt: string;
}

export default function UserBalanceManagement() {
  const { data: session } = useSession();
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [amount, setAmount] = useState('');
  const [action, setAction] = useState<'add' | 'deduct'>('add');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  // Filter users based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredUsers(users);
    } else {
      const filtered = users.filter(user => 
        user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.name && user.name.toLowerCase().includes(searchTerm.toLowerCase()))
      );
      setFilteredUsers(filtered);
    }
  }, [users, searchTerm]);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users');
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
        setError(''); // Clear any previous errors
      } else {
        setError('Failed to fetch users');
      }
    } catch (error) {
      setError('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const handleBalanceUpdate = async () => {
    if (!selectedUser || !amount || parseFloat(amount) <= 0) {
      setError('Please select a user and enter a valid amount');
      return;
    }

    setProcessing(true);
    setError('');

    try {
      const response = await fetch('/api/admin/user-balance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: selectedUser._id,
          amount: parseFloat(amount),
          action,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        // Update user in the list
        setUsers(users.map(user => 
          user._id === selectedUser._id 
            ? { ...user, balance: data.user.balance }
            : user
        ));
        setSelectedUser(null);
        setAmount('');
        // Show success message instead of alert
        setError('Balance updated successfully!');
        setTimeout(() => setError(''), 3000);
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to update balance');
      }
    } catch (error) {
      setError('Error updating balance');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Error/Success Message */}
      {error && (
        <div className={`p-4 rounded-xl border ${
          error.includes('success') 
            ? 'bg-green-500/20 border-green-500/50 text-green-300' 
            : 'bg-red-500/20 border-red-500/50 text-red-300'
        }`}>
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="h-5 w-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
            </svg>
          </div>
          <input
            type="text"
            placeholder="Search users by username, email, or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-gray-800/70 border border-gray-700 rounded-lg focus:ring-green-500 focus:border-green-500 text-white placeholder-gray-400"
          />
        </div>
        {searchTerm && (
          <div className="mt-2 text-sm text-gray-400">
            Showing {filteredUsers.length} of {users.length} users
          </div>
        )}
      </div>

      {/* Balance Management Form */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 p-6 bg-gray-800/50 rounded-xl border border-gray-700/50">
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Select User
          </label>
          <select
            value={selectedUser?._id || ''}
            onChange={(e) => {
              const user = users.find(u => u._id === e.target.value);
              setSelectedUser(user || null);
            }}
            className="w-full px-4 py-3 bg-gray-700/70 border border-gray-600 rounded-lg focus:ring-green-500 focus:border-green-500 text-white text-sm"
          >
            <option value="">Select User</option>
            {filteredUsers.map(user => (
              <option key={user._id} value={user._id}>
                {user.username} ({user.email}) - ฿{(user.balance || 0).toLocaleString()} {user.isAdmin ? '(Admin)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Amount
          </label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            min="0"
            step="0.01"
            className="w-full px-4 py-3 bg-gray-700/70 border border-gray-600 rounded-lg focus:ring-green-500 focus:border-green-500 text-white text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Action
          </label>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as 'add' | 'deduct')}
            className="w-full px-4 py-3 bg-gray-700/70 border border-gray-600 rounded-lg focus:ring-green-500 focus:border-green-500 text-white text-sm"
          >
            <option value="add">Add Money</option>
            <option value="deduct">Deduct Money</option>
          </select>
        </div>

        <div className="flex items-end">
          <button
            onClick={handleBalanceUpdate}
            disabled={processing || !selectedUser || !amount}
            className="w-full bg-gradient-to-r from-green-600 to-green-500 text-white px-4 py-3 rounded-lg hover:from-green-500 hover:to-green-400 disabled:from-gray-600 disabled:to-gray-600 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 text-sm font-medium"
          >
            {processing ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              'Update Balance'
            )}
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-gray-800/30 rounded-xl border border-gray-700/50 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-700/30">
              <tr className="border-b border-gray-600">
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-300">
                  User
                </th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-300">
                  Email
                </th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-300">
                  Balance
                </th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-300">
                  Role
                </th>
                <th className="px-6 py-4 text-left text-sm font-medium text-gray-300">
                  Joined Date
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700/50">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <tr key={user._id} className="hover:bg-gray-700/20 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div>
                          <div className="text-sm font-medium text-white">
                            {user.name || user.username}
                          </div>
                          <div className="text-sm text-gray-400">
                            @{user.username}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-300">
                      {user.email}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-lg font-semibold text-green-400">
                        ฿{(user.balance || 0).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${
                        user.isAdmin 
                          ? 'bg-purple-500/20 text-purple-300' 
                          : 'bg-blue-500/20 text-blue-300'
                      }`}>
                        {user.isAdmin ? 'Admin' : 'User'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {new Date(user.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <div className="text-gray-400">
                      <svg className="mx-auto h-12 w-12 text-gray-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                      </svg>
                      <p className="text-lg font-medium">
                        {searchTerm ? 'No users found matching your search.' : 'No users found.'}
                      </p>
                      {searchTerm && (
                        <button
                          onClick={() => setSearchTerm('')}
                          className="mt-2 text-green-400 hover:text-green-300 underline"
                        >
                          Clear search
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );}
