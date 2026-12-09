import React, { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import HealthcareAssistant from '../components/HealthcareAssistant'

/**
 * PublicLayout
 * A unified, responsive global layout providing sticky Navbar,
 * consistent content container, automatic scroll-to-top,
 * persistent Footer, and the Healthcare AI Assistant across all public & patient pages.
 */
const PublicLayout = () => {
    const { pathname } = useLocation()

    // Scroll to top automatically on route changes
    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }, [pathname])

    return (
        <div className='min-h-screen flex flex-col bg-white text-gray-800 font-sans antialiased selection:bg-primary/20 selection:text-primary'>
            {/* Global Sticky Navigation Bar */}
            <Navbar />

            {/* Main Content Area */}
            <main className='flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6'>
                <Outlet />
            </main>

            {/* Global Footer */}
            <Footer />

            {/* Floating Healthcare AI Assistant */}
            <HealthcareAssistant />
        </div>
    )
}

export default PublicLayout
