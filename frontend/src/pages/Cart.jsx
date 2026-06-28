import React, { useState, useEffect } from 'react';
import { Trash2, ShieldCheck, ArrowRight, CreditCard, Lock, ShoppingBag, Sparkles, Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import './Cart.css';

export default function Cart() {
    const [cartItems, setCartItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [paymentSuccess, setPaymentSuccess] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchCart = async () => {
            try {
                const res = await api.get('/user/cart');
                setCartItems(res.data);
            } catch (err) {
                console.error("Error fetching cart:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchCart();
    }, []);

    const handleRemove = async (id) => {
        try {
            await api.delete(`/user/cart/${id}`);
            setCartItems(cartItems.filter(item => item.id !== id));
        } catch (err) {
            console.error("Error removing from cart:", err);
        }
    };

    const handleCheckoutProcess = async (e) => {
        e.preventDefault();
        setIsCheckingOut(true);
        
        try {
            await api.post('/user/checkout');
            setPaymentSuccess(true);
            setTimeout(() => navigate('/dashboard'), 2500);
        } catch (err) {
            console.error("Checkout error:", err);
            setIsCheckingOut(false);
            alert("Error during checkout: " + (err.response?.data?.message || err.message));
        }
    };

    const totalPrice = cartItems.reduce((acc, current) => acc + current.price, 0).toFixed(2);

    if (paymentSuccess) {
        return (
            <div className="cart-page container min-h-[80vh] flex items-center justify-center animate-fade-up">
                <div className="glass-panel p-16 rounded-[3rem] text-center max-w-xl border-none shadow-2xl">
                    <div className="w-24 h-24 rounded-full bg-primary/20 text-primary flex items-center justify-center mb-8 mx-auto animate-bounce">
                        <ShieldCheck size={48} />
                    </div>
                    <h1 className="text-4xl font-black mb-4">Mastery Awaits!</h1>
                    <p className="text-muted font-medium text-lg mb-8">Your investment in professional growth has been confirmed. Redirecting to your transformation dashboard.</p>
                    <div className="flex justify-center">
                        <div className="animate-spin h-8 w-8 border-b-2 border-primary"></div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="cart-page container py-16 animate-fade-up">
            <header className="mb-12">
                <div className="flex items-center gap-3 text-primary font-bold mb-2">
                    <ShoppingBag size={20} />
                    <span>Investment Portfolio</span>
                </div>
                <h1 className="text-5xl font-black mb-4">Your <span className="text-primary">Selection</span></h1>
                <p className="text-muted font-medium text-lg">Secure your path to professional excellence.</p>
            </header>

            <div className="flex flex-col lg:flex-row gap-12">
                <div className="flex-1">
                    {loading ? (
                        <div className="p-20 text-center glass-panel rounded-[2rem]">
                            <div className="animate-spin h-10 w-10 border-b-2 border-primary mx-auto mb-4"></div>
                            <p className="text-muted font-bold">Reviewing your selection...</p>
                        </div>
                    ) : cartItems.length === 0 ? (
                        <div className="empty-cart glass-panel p-20 rounded-[3rem] text-center border-none shadow-sm">
                            <Sparkles size={60} className="mb-6 mx-auto opacity-10" />
                            <h2 className="text-2xl font-bold mb-4">Your portfolio is empty</h2>
                            <p className="text-muted mb-8 max-w-sm mx-auto font-medium">Discover the soft skills that will define your future career success.</p>
                            <Link to="/courses" className="btn btn-primary px-10 py-4 rounded-2xl font-black shadow-lg shadow-primary/20">Explore Programs</Link>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {cartItems.map((item) => (
                                <div key={item.id} className="glass-panel p-8 rounded-[2.5rem] flex flex-col md:flex-row items-center justify-between border-none shadow-sm hover:shadow-xl transition-all group">
                                    <div className="flex items-center gap-6">
                                        <div className="w-20 h-20 rounded-[1.5rem] bg-primary/10 flex items-center justify-center text-primary font-black">
                                            {item.category?.substring(0, 2).toUpperCase() || 'SS'}
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold mb-1 group-hover:text-primary transition-colors">{item.title}</h3>
                                            <div className="flex items-center gap-3">
                                                <span className="text-[10px] font-black uppercase tracking-widest text-primary/40">{item.category}</span>
                                                <div className="w-1 h-1 bg-slate-200 rounded-full"></div>
                                                <span className="text-xs text-muted font-bold">Mentor: {item.instructor}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-8 mt-6 md:mt-0">
                                        <div className="text-2xl font-black text-dark">
                                            ${item.price}
                                        </div>
                                        <button
                                            className="w-12 h-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-500 hover:text-white transition-all shadow-sm"
                                            onClick={() => handleRemove(item.id)}
                                        >
                                            <Trash2 size={20} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {cartItems.length > 0 && (
                    <aside className="w-full lg:w-[450px] shrink-0">
                        <div className="glass-panel p-10 rounded-[3rem] border-none shadow-2xl sticky top-24">
                            <h3 className="text-2xl font-bold mb-8">Summary</h3>
                            
                            <div className="space-y-4 mb-10">
                                <div className="flex justify-between text-muted font-bold">
                                    <span>Program Subtotal</span>
                                    <span>${totalPrice}</span>
                                </div>
                                <div className="flex justify-between text-muted font-bold">
                                    <span>Skill Assessment Tax</span>
                                    <span>$0.00</span>
                                </div>
                                <div className="h-[1px] bg-slate-100 my-4"></div>
                                <div className="flex justify-between text-dark text-3xl font-black">
                                    <span>Total</span>
                                    <span className="text-primary">${totalPrice}</span>
                                </div>
                            </div>

                            <form onSubmit={handleCheckoutProcess} className="space-y-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted">Secure Payment Entry</label>
                                    <div className="relative group">
                                        <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 text-muted group-focus-within:text-primary transition-colors" size={20} />
                                        <input 
                                            type="text" 
                                            required 
                                            placeholder="Card Number" 
                                            className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-slate-100 focus:border-primary outline-none font-bold transition-all" 
                                        />
                                    </div>
                                    <div className="flex gap-4">
                                        <input type="text" required placeholder="MM/YY" className="flex-1 px-4 py-4 rounded-2xl border-2 border-slate-100 focus:border-primary outline-none font-bold transition-all" />
                                        <input type="text" required placeholder="CVC" className="flex-1 px-4 py-4 rounded-2xl border-2 border-slate-100 focus:border-primary outline-none font-bold transition-all" />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    className="btn btn-primary w-full py-5 rounded-[2rem] font-black text-xl shadow-2xl shadow-primary/30 flex justify-center items-center gap-3 hover:scale-[1.02] transition-transform disabled:opacity-30"
                                    disabled={isCheckingOut}
                                >
                                    {isCheckingOut ? (
                                        <div className="animate-spin h-6 w-6 border-b-2 border-white"></div>
                                    ) : (
                                        <>Finalize Enrollment <ArrowRight size={24} /></>
                                    )}
                                </button>
                            </form>

                            <div className="flex items-center justify-center gap-3 mt-8 pt-8 border-t border-slate-50">
                                <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary/40">
                                    <Lock size={12} />
                                    <span>256-Bit SSL Encryption</span>
                                </div>
                                <div className="w-1 h-1 bg-slate-200 rounded-full"></div>
                                <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-primary/40">
                                    <ShieldCheck size={12} />
                                    <span>Guaranteed Mastery</span>
                                </div>
                            </div>
                        </div>
                    </aside>
                )}
            </div>
        </div>
    );
}
