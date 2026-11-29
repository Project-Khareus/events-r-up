import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { escapeHtml } from '../../shared/emailLayout.js';
import { registeredEmail } from '../../shared/registeredRecipient.js';

const BRAND = 'Khareus';
const SITE_URL = 'https://khareus.com';

function emailTemplate(title, titleColor, content) {
    return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff;">
        <div style="padding: 32px 24px;">
            <h1 style="color: ${titleColor}; font-size: 24px; margin: 0 0 20px 0;">${title}</h1>
            ${content}
        </div>
        <div style="border-top: 1px solid #E2E8F0; padding: 20px 24px; text-align: center;">
            <p style="color: #94A3B8; font-size: 12px; margin: 0 0 8px 0;">
                &copy; ${new Date().getFullYear()} ${BRAND}. All rights reserved.
            </p>
            <p style="color: #94A3B8; font-size: 11px; margin: 0;">
                You're receiving this because you have an account on ${BRAND}.
            </p>
        </div>
    </div>`;
}

function button(text, url, color = '#A97E2E') {
    return `<a href="${url}" style="display: inline-block; padding: 12px 28px; background-color: ${color}; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; margin: 16px 0;">${text}</a>`;
}

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
        const { bookingId, newStatus } = await req.json();

        if (!bookingId || !newStatus) {
            return Response.json({ error: 'Booking ID and status required' }, { status: 400 });
        }

        const booking = await base44.asServiceRole.entities.Booking.get(bookingId);
        if (!booking) {
            return Response.json({ error: 'Booking not found' }, { status: 404 });
        }

        const vendor = await base44.asServiceRole.entities.Vendor.get(booking.vendor_id);
        if (!vendor) return Response.json({ error: 'Vendor not found' }, { status: 404 });
        const isVendorUser = vendor.user_id === user.id;
        const isCustomerQuoteReply = booking.user_id === user.id
            && booking.request_type === 'quote'
            && ['confirmed', 'declined'].includes(newStatus);
        if (user.role !== 'admin' && !isVendorUser && !isCustomerQuoteReply) {
            return Response.json({ error: 'Forbidden' }, { status: 403 });
        }

        // Customer accepted or declined a quote: tell the vendor
        if (isCustomerQuoteReply && !isVendorUser) {
            const vendorEmail = await registeredEmail(base44, vendor.user_id);
            if (vendorEmail) {
                const accepted = newStatus === 'confirmed';
                const who = escapeHtml(booking.user_name);
                const content = `
                    <p style="color: #334155; font-size: 15px; line-height: 1.6;">
                        ${accepted
                            ? `Good news: <strong>${who}</strong> accepted your quote of <strong>${escapeHtml(booking.quote_currency || 'GHS')} ${escapeHtml(booking.quote_amount)}</strong> for ${escapeHtml(booking.event_date)}. Message them to agree the next steps.`
                            : `<strong>${who}</strong> has decided not to go ahead with your quote this time.`}
                    </p>
                    ${button('Open Booking Requests', `${SITE_URL}/Bookings`)}
                `;
                await base44.asServiceRole.integrations.Core.SendEmail({
                    to: vendorEmail,
                    subject: accepted ? `${booking.user_name} accepted your quote` : `Quote update from ${booking.user_name}`,
                    body: emailTemplate(accepted ? 'Quote Accepted' : 'Quote Declined', accepted ? '#A97E2E' : '#64748B', content)
                });
            }
            return Response.json({ success: true });
        }

        const vendorName = escapeHtml(vendor.business_name);
        const customerName = escapeHtml(booking.user_name);
        const eventDate = escapeHtml(booking.event_date);
        const guestCount = escapeHtml(booking.guest_count);

        const statusConfig = {
            quoted: {
                subject: `${vendorName} sent you a quote`,
                color: '#A97E2E',
                title: 'You have a quote',
                message: `<strong>${vendorName}</strong> has replied to your request with a price of <strong>${escapeHtml(booking.quote_currency || 'GHS')} ${escapeHtml(booking.quote_amount)}</strong>.`,
                extra: `
                    ${booking.vendor_note ? `<p style="color: #334155; font-size: 15px; line-height: 1.6;"><em>"${escapeHtml(booking.vendor_note)}"</em></p>` : ''}
                    <p style="color: #334155; font-size: 15px; line-height: 1.6;">Compare it with any other quotes, then accept or decline in My Bookings.</p>
                    ${button('Review the quote', `${SITE_URL}/Bookings`)}
                `
            },
            confirmed: {
                subject: `✅ Booking Confirmed with ${vendorName}`,
                color: '#10B981',
                title: '✅ Booking Confirmed',
                message: `Great news! Your booking with <strong>${vendorName}</strong> has been confirmed.`,
                extra: `<p style="color: #334155; font-size: 15px; line-height: 1.6;">Your event is all set! If you have any questions, feel free to message the vendor directly through the platform.</p>`
            },
            declined: {
                subject: `Booking Update from ${vendorName}`,
                color: '#DC2626',
                title: 'Booking Update',
                message: `Unfortunately, <strong>${vendorName}</strong> is unable to accept your booking request.`,
                extra: `
                    <p style="color: #334155; font-size: 15px; line-height: 1.6;">Don't worry! There are many other great vendors available.</p>
                    ${button('Browse Vendors', `${SITE_URL}/VendorMarketplace`)}
                `
            },
            completed: {
                subject: `Thanks for choosing ${vendorName}!`,
                color: '#8B5CF6',
                title: '🎉 Event Complete',
                message: `Your event with <strong>${vendorName}</strong> is complete. We hope everything went smoothly!`,
                extra: `
                    <p style="color: #334155; font-size: 15px; line-height: 1.6;">We'd love to hear about your experience! Please take a moment to leave a review.</p>
                    ${button('Leave a Review', `${SITE_URL}/VendorDetail?id=${vendor.id}#reviews`)}
                `
            }
        };

        const config = statusConfig[newStatus];
        if (!config) {
            return Response.json({ success: true, message: 'No email for this status' });
        }

        const customerRecipient = booking.created_by_id === booking.user_id ? await registeredEmail(base44, booking.created_by_id) : null;
        if (customerRecipient) {
            const content = `
                <p style="color: #334155; font-size: 15px; line-height: 1.6;">Hi ${customerName},</p>
                <p style="color: #334155; font-size: 15px; line-height: 1.6;">${config.message}</p>
                <div style="background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${config.color};">
                    <p style="margin: 6px 0; color: #334155; font-size: 14px;"><strong>Vendor:</strong> ${vendorName}</p>
                    <p style="margin: 6px 0; color: #334155; font-size: 14px;"><strong>Event Date:</strong> ${eventDate}</p>
                    <p style="margin: 6px 0; color: #334155; font-size: 14px;"><strong>Guest Count:</strong> ${guestCount}</p>
                    <p style="margin: 6px 0; color: #334155; font-size: 14px;"><strong>Status:</strong> <span style="color: ${config.color}; font-weight: bold;">${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)}</span></p>
                </div>
                ${config.extra}
                ${button('View All Bookings', `${SITE_URL}/Bookings`, '#64748B')}
            `;

            await base44.asServiceRole.integrations.Core.SendEmail({
                to: customerRecipient,
                subject: config.subject,
                body: emailTemplate(config.title, config.color, content)
            });
        }

        return Response.json({ success: true });
    } catch (error) {
        console.error('Error sending status change notification:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
});