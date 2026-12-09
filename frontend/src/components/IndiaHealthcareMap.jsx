import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const createPinIcon = (isSelected, isAccepting) => {
    const fill = isSelected ? '#7c3aed' : isAccepting ? '#4f46e5' : '#0f766e'
    const ring = isSelected ? 'rgba(124, 58, 237, 0.28)' : 'rgba(79, 70, 229, 0.16)'
    const size = isSelected ? 34 : 28

    return L.divIcon({
        className: 'custom-prescripto-marker',
        html: `
            <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${ring};display:flex;align-items:center;justify-content:center;">
                <div style="width:${size - 10}px;height:${size - 10}px;border-radius:9999px;background:${fill};border:2.5px solid #ffffff;box-shadow:0 3px 8px rgba(15,23,42,0.28);"></div>
            </div>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2)]
    })
}

const escapeHtml = (str = '') =>
    String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')

const IndiaHealthcareMap = ({
    hospitals = [],
    selectedHospitalId = '',
    onSelectHospital,
    onNavigateHospital,
    heightClass = 'h-[460px]',
    centerLat = 30.9,
    centerLng = 76.6,
    zoom = 6
}) => {
    const containerRef = useRef(null)
    const mapRef = useRef(null)
    const markersLayerRef = useRef(null)

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return

        const map = L.map(containerRef.current, {
            center: [centerLat, centerLng],
            zoom,
            scrollWheelZoom: true
        })

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(map)

        const layerGroup = L.layerGroup().addTo(map)
        mapRef.current = map
        markersLayerRef.current = layerGroup

        return () => {
            map.remove()
            mapRef.current = null
            markersLayerRef.current = null
        }
    }, [centerLat, centerLng, zoom])

    useEffect(() => {
        const map = mapRef.current
        const layer = markersLayerRef.current
        if (!map || !layer) return

        layer.clearLayers()

        const validHospitals = hospitals.filter(
            (h) =>
                typeof h.latitude === 'number' &&
                Number.isFinite(h.latitude) &&
                typeof h.longitude === 'number' &&
                Number.isFinite(h.longitude)
        )

        if (validHospitals.length === 0) {
            map.setView([centerLat, centerLng], zoom)
            return
        }

        const bounds = []

        validHospitals.forEach((hosp) => {
            const isSelected = String(hosp._id) === String(selectedHospitalId)
            const isAccepting = hosp.doctorCount > 0 || hosp.appointmentBookingAvailable
            const marker = L.marker([hosp.latitude, hosp.longitude], {
                icon: createPinIcon(isSelected, isAccepting)
            })

            const specs = Array.isArray(hosp.availableSpecialties)
                ? hosp.availableSpecialties.slice(0, 4).join(', ')
                : ''
            const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${hosp.latitude},${hosp.longitude}`

            const popupHtml = `
                <div style="min-width:220px;max-width:260px;font-family:system-ui,sans-serif;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#4f46e5;margin-bottom:2px;">
                        ${escapeHtml(hosp.type || 'Healthcare Facility')}
                    </div>
                    <div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:4px;">
                        ${escapeHtml(hosp.name)}
                    </div>
                    <div style="font-size:11px;color:#4b5563;margin-bottom:6px;">
                        ${escapeHtml([hosp.address || hosp.line1, hosp.city, hosp.state, hosp.pinCode].filter(Boolean).join(', '))}
                    </div>
                    ${
                        hosp.phone
                            ? `<div style="font-size:11px;color:#1d4ed8;margin-bottom:6px;font-weight:600;">
                                📞 ${escapeHtml(hosp.phone)}
                               </div>`
                            : ''
                    }
                    ${
                        specs
                            ? `<div style="font-size:10px;color:#374151;background:#f3f4f6;padding:4px 6px;border-radius:6px;margin-bottom:8px;">
                                <strong>Specialties:</strong> ${escapeHtml(specs)}
                               </div>`
                            : ''
                    }
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;">
                        <button data-hospital-id="${escapeHtml(hosp._id)}" style="background:#4f46e5;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:11px;font-weight:600;cursor:pointer;">
                            Book Appointment / Details
                        </button>
                        <a href="${directionsUrl}" target="_blank" rel="noopener noreferrer" style="background:#f3f4f6;color:#1f2937;text-decoration:none;border-radius:6px;padding:6px 10px;font-size:11px;font-weight:600;">
                            Directions
                        </a>
                    </div>
                </div>
            `

            marker.bindPopup(popupHtml)
            marker.on('click', () => {
                onSelectHospital?.(hosp)
            })
            marker.on('popupopen', (e) => {
                const el = e.popup.getElement()
                const btn = el?.querySelector('button[data-hospital-id]')
                if (btn) {
                    btn.onclick = () => {
                        onNavigateHospital?.(hosp._id)
                    }
                }
            })

            marker.addTo(layer)
            bounds.push([hosp.latitude, hosp.longitude])
        })

        if (selectedHospitalId) {
            const focused = validHospitals.find((h) => String(h._id) === String(selectedHospitalId))
            if (focused) {
                map.setView([focused.latitude, focused.longitude], Math.max(map.getZoom(), 12), {
                    animate: true
                })
                return
            }
        }

        if (bounds.length === 1) {
            map.setView(bounds[0], 13)
        } else if (bounds.length > 1) {
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 })
        }
    }, [hospitals, selectedHospitalId, centerLat, centerLng, zoom, onSelectHospital, onNavigateHospital])

    return (
        <div className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-gray-200 bg-slate-100 relative z-0`}>
            <div ref={containerRef} className='w-full h-full' />
        </div>
    )
}

export default IndiaHealthcareMap
