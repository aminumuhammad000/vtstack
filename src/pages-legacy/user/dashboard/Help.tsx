'use client';

import React, { useState, useEffect } from 'react';
import api from '@/services/api';
import { Send, MessageSquare, CheckCircle2, AlertCircle, History, Clock, CheckCircle, HelpCircle, Mail, Phone, RefreshCw } from 'lucide-react';

interface HelpMessage {
    _id: string;
    subject: string;
    message: string;
    status: 'pending' | 'in_progress' | 'resolved';
    createdAt: string;
    direction?: 'sent' | 'received';
    sender?: string;
    adminReply?: string;
}

export const Help: React.FC = () => {
    const [subject, setSubject] = useState('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');
    const [messages, setMessages] = useState<HelpMessage[]>([]);
    const [isLoadingMessages, setIsLoadingMessages] = useState(true);
    const [filter, setFilter] = useState<'all' | 'sent' | 'received'>('all');
    const [expandedId, setExpandedId] = useState<string | null>(null);

    useEffect(() => {
        fetchMessages();
    }, []);

    const fetchMessages = async () => {
        try {
            const response = await api.get('/help/my-messages');
            if (response.data.success) {
                setMessages(response.data.data);
            }
        } catch (err) {
            console.error('Failed to fetch messages:', err);
        } finally {
            setIsLoadingMessages(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setSuccess('');

        try {
            await api.post('/help', {
                subject,
                message,
            });
            setSuccess('Your message has been sent successfully. We will get back to you shortly.');
            setSubject('');
            setMessage('');
            fetchMessages();
        } catch (err: any) {
            console.error('Failed to send help message:', err);
            setError(err.response?.data?.message || 'Failed to send message. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'resolved':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-100 text-green-700 whitespace-nowrap shrink-0"><CheckCircle size={12} /> Resolved</span>;
            case 'in_progress':
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 whitespace-nowrap shrink-0"><Clock size={12} /> In Progress</span>;
            default:
                return <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 whitespace-nowrap shrink-0"><Clock size={12} /> Pending</span>;
        }
    };

    return (
        <div className="max-w-7xl mx-auto p-1 sm:p-2 md:p-4 space-y-5 md:space-y-8 animate-fade-in min-w-0">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 tracking-tight">Help Center</h1>
                    <p className="text-gray-500 mt-2 text-sm max-w-xl">
                        Have a question or run into an issue? Send us a message and we'll help you out.
                    </p>
                </div>
                <div className="p-3 bg-white rounded-xl text-primary-600 shadow-sm border border-gray-100 self-start md:self-center shrink-0 w-fit">
                    <HelpCircle size={32} />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                    {/* Form Card */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                            <div className="p-2.5 bg-primary-100 text-primary-700 rounded-xl">
                                <Send size={20} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-900">Send a Message</h3>
                                <p className="text-xs text-gray-500">We typically respond within 24 hours</p>
                            </div>
                        </div>
                        <div className="p-6 md:p-8">
                            {success && (
                                <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3 animate-fade-in">
                                    <CheckCircle2 size={20} className="text-green-600 flex-shrink-0" />
                                    <p className="text-sm text-green-800 font-medium">{success}</p>
                                </div>
                            )}

                            {error && (
                                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center gap-3 animate-fade-in">
                                    <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
                                    <p className="text-sm text-red-800 font-medium">{error}</p>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Subject</label>
                                    <input
                                        type="text"
                                        className="w-full px-4 py-3.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all font-medium text-gray-900 placeholder:text-gray-400 bg-gray-50 text-sm"
                                        placeholder="What is this about?"
                                        value={subject}
                                        onChange={(e) => setSubject(e.target.value)}
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Message</label>
                                    <textarea
                                        className="w-full px-4 py-3.5 rounded-xl border border-gray-200 focus:border-primary-500 focus:ring-1 focus:ring-primary-500 outline-none transition-all font-medium text-gray-900 placeholder:text-gray-400 bg-gray-50 text-sm resize-none"
                                        placeholder="Describe your issue or question in detail..."
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        required
                                        rows={6}
                                    ></textarea>
                                </div>

                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        className="w-full sm:w-auto px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg disabled:opacity-70 disabled:cursor-not-allowed transform active:scale-95"
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        ) : (
                                            <>
                                                <Send size={18} />
                                                Send Message
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>

                    {/* Message History */}
                    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden min-w-0">
                        <div className="p-4 sm:p-6 border-b border-gray-100 flex flex-col gap-4">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start sm:items-center gap-3 min-w-0">
                                    <div className="p-2.5 bg-gray-100 text-gray-600 rounded-xl shrink-0">
                                        <History size={20} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">Message History</h3>
                                        <p className="text-xs text-gray-500 mt-0.5 leading-snug">Track sent tickets and replies from VTStack Support</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsLoadingMessages(true);
                                        void fetchMessages();
                                    }}
                                    disabled={isLoadingMessages}
                                    className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 border border-gray-200 rounded-xl transition-all shrink-0 disabled:opacity-50"
                                    title="Refresh messages"
                                    aria-label="Refresh messages"
                                >
                                    <RefreshCw size={16} className={isLoadingMessages ? 'animate-spin text-primary-600' : ''} />
                                </button>
                            </div>

                            <div className="w-full overflow-x-auto pb-0.5">
                                <div className="inline-flex min-w-full sm:min-w-0 bg-gray-100 p-1 rounded-xl text-xs font-semibold gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setFilter('all')}
                                        className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap text-center ${filter === 'all' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                    >
                                        All
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilter('sent')}
                                        className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap text-center ${filter === 'sent' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                    >
                                        Sent by Me
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFilter('received')}
                                        className={`flex-1 sm:flex-none px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap text-center ${filter === 'received' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'}`}
                                    >
                                        From Support
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 sm:p-6 md:p-8">
                            {isLoadingMessages ? (
                                <div className="flex justify-center py-12">
                                    <div className="w-10 h-10 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin"></div>
                                </div>
                            ) : (
                                (() => {
                                    const filtered = messages.filter((m) => {
                                        if (filter === 'sent') return m.direction !== 'received';
                                        if (filter === 'received') return m.direction === 'received';
                                        return true;
                                    });

                                    if (filtered.length === 0) {
                                        return (
                                            <div className="text-center py-10 sm:py-12 px-4">
                                                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 text-gray-300 border border-gray-100">
                                                    <MessageSquare size={28} />
                                                </div>
                                                <p className="text-sm font-bold text-gray-500">No support messages found.</p>
                                                <p className="text-xs text-gray-400 mt-1 max-w-xs mx-auto">Submit a ticket using the form above to reach support.</p>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div className="space-y-4">
                                            {filtered.map((msg) => {
                                                const isReceived = msg.direction === 'received';
                                                const isExpanded = expandedId === msg._id;
                                                return (
                                                    <div
                                                        key={msg._id}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => setExpandedId(isExpanded ? null : msg._id)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') {
                                                                e.preventDefault();
                                                                setExpandedId(isExpanded ? null : msg._id);
                                                            }
                                                        }}
                                                        className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500/30 min-w-0 ${
                                                            isReceived
                                                                ? 'border-indigo-100 bg-indigo-50/40 hover:border-indigo-300'
                                                                : 'border-gray-200 bg-gray-50/60 hover:border-primary-200 hover:bg-white'
                                                        }`}
                                                    >
                                                        <div className="flex flex-col gap-2.5 mb-3">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <span
                                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                                                                        isReceived
                                                                            ? 'bg-indigo-600 text-white'
                                                                            : 'bg-slate-200 text-slate-700'
                                                                    }`}
                                                                >
                                                                    {isReceived ? 'From Support' : 'Sent by You'}
                                                                </span>
                                                                {getStatusBadge(msg.status)}
                                                            </div>
                                                            <h4 className="font-bold text-gray-900 text-sm sm:text-base leading-snug break-words">
                                                                {msg.subject}
                                                            </h4>
                                                        </div>

                                                        <p className={`text-sm text-gray-700 leading-relaxed whitespace-pre-line break-words ${isExpanded ? '' : 'line-clamp-2'}`}>
                                                            {msg.message}
                                                        </p>

                                                        {msg.adminReply && (
                                                            <div className="mt-3 p-3.5 bg-green-50 border border-green-200 rounded-xl text-sm">
                                                                <p className="text-[11px] font-bold text-green-800 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                                                                    <CheckCircle size={13} className="text-green-600 shrink-0" />
                                                                    <span>VTStack Support Response</span>
                                                                </p>
                                                                <p className="text-green-900 leading-relaxed whitespace-pre-line break-words">
                                                                    {msg.adminReply}
                                                                </p>
                                                            </div>
                                                        )}

                                                        <div className="mt-3 pt-2.5 border-t border-gray-200/70 flex flex-wrap items-center justify-between gap-2">
                                                            <span className="text-[11px] font-medium text-gray-400">
                                                                {new Date(msg.createdAt).toLocaleString()}
                                                            </span>
                                                            <span className="text-[11px] text-primary-600 font-semibold hover:underline whitespace-nowrap">
                                                                {isExpanded ? 'Show Less ▲' : 'Read Full Thread ▼'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })()
                            )}
                        </div>
                    </div>
                </div>

                {/* Sidebar Contact Info */}
                <div className="space-y-6">
                    <div className="bg-gray-900 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                            <MessageSquare size={100} />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-xl flex items-center justify-center mb-6 border border-white/10">
                                <MessageSquare size={24} />
                            </div>
                            <h3 className="text-xl font-bold mb-2">Live Chat</h3>
                            <p className="text-gray-400 text-sm mb-8 font-medium leading-relaxed">Chat with our support team in real-time for instant assistance.</p>
                            <button className="w-full py-3.5 bg-white text-gray-900 font-bold rounded-xl hover:bg-gray-50 transition-all shadow-lg transform active:scale-95 text-sm flex items-center justify-center gap-2">
                                Start Chat
                            </button>
                        </div>
                    </div>

                    <div className="bg-green-600 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                            <Phone size={100} />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-xl flex items-center justify-center mb-6 border border-white/10">
                                <Phone size={24} />
                            </div>
                            <h3 className="text-xl font-bold mb-2">WhatsApp / Call</h3>
                            <p className="text-green-100 text-sm mb-5 font-semibold">
                                <a href="tel:+2349100336631" className="hover:underline">+2349100336631</a>
                            </p>
                            <div className="flex flex-col gap-2">
                                <a href="https://wa.me/2349100336631" target="_blank" rel="noopener noreferrer" className="w-full py-3 bg-white text-green-700 font-bold rounded-xl hover:bg-green-50 transition-all shadow-lg transform active:scale-95 text-sm flex items-center justify-center gap-2">
                                    Message on WhatsApp
                                </a>
                                <a href="tel:+2349100336631" className="w-full py-2.5 bg-white/15 border border-white/25 text-white font-bold rounded-xl hover:bg-white/25 transition-all text-sm flex items-center justify-center gap-2">
                                    Call +2349100336631
                                </a>
                            </div>
                        </div>
                    </div>

                    <div className="bg-primary-600 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                            <Mail size={100} />
                        </div>
                        <div className="relative z-10">
                            <div className="w-12 h-12 bg-white/10 backdrop-blur-md rounded-xl flex items-center justify-center mb-6 border border-white/10">
                                <Mail size={24} />
                            </div>
                            <h3 className="text-xl font-bold mb-2">Email Support</h3>
                            <p className="text-primary-100 text-sm mb-6 font-medium">support@vtstack.ng</p>
                            <a href="mailto:support@vtstack.ng" className="w-full py-3.5 bg-white text-primary-700 font-bold rounded-xl hover:bg-primary-50 transition-all shadow-lg transform active:scale-95 text-sm flex items-center justify-center gap-2">
                                Send Email
                                <Send size={16} />
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
