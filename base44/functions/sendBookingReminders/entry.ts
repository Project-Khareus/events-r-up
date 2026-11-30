import { createClientFromRequest } from 'npm:@base44/sdk@0.8.20';
import { escapeHtml } from '../../shared/emailLayout.js';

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

function button(text, url, color = '#4F46E5') {
    return `<a href="${url}" style="display: inline-block; padding: 12px 28px; background-color: ${color}; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; margin: 16px 0;">${text}</a>`;
}

function infoCard(items, borderColor = '#4F46E5') {
    return `
    <div style="background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${borderColor};">
        ${items.map(([label, value]) => value ? `<p style="margin: 6px 0; color: #334155; font-size: 14px;"><strong>${label}:</strong> ${escapeHtml(value)}</p>` : '').join('')}
    </div>`;
}

export default async function(req) {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
        if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
        
        const today = new Date();
        const sevenDaysFromNow = new Date(today);
        sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
        const oneDayFromNow = new Date(today);
        oneDayFromNow.setDate(oneDayFromNow.getDate() + 1);

        const sevenDaysDate = sevenDaysFromNow.toISOString().split('T')[0];
        const oneDayDate = oneDayFromNow.toISOString().split('T')[0];

        const allBookings = await base44.asServiceRole.entities.Booking.filter({ status: 'confirmed', event_date: { $in: [sevenDaysDate, oneDayDate] } });
        const vendorIds = [...new Set(allBookings.map((booking) => booking.vendor_id).filter(Boolean))];
        const vendorPage = vendorIds.length ? await base44.asServiceRole.entities.Vendor.filter({ id: { $in: vendorIds } }, { limit: 5000 }) : { items: [] };
        const vendors = new Map(vendorPage.items.map((vendor) => [vendor.id, vendor]));
        const accountIds = [...new Set([...allBookings.filter((booking) => booking.created_by_id && booking.created_by_id === booking.user_id).map((booking) => booking.created_by_id), ...vendorPage.items.map((vendor) => vendor.user_id)].filter(Boolean))];
        const accounts = accountIds.length ? await base44.asServiceRole.entities.User.filter({ id: { $in: accountIds } }, '-created_date', 5000) : [];
        const emails = new Map(accounts.map((account) => [account.id, account.email]));

        let remindersSent = 0;

        for (const booking of allBookings) {
            if (!booking.event_date) continue;

            const eventDate = booking.event_date;
            let daysUntilEvent = null;

            if (eventDate === sevenDaysDate) daysUntilEvent = 7;
            else if (eventDate === oneDayDate) daysUntilEvent = 1;

            if (daysUntilEvent) {
                const vendor = vendors.get(booking.vendor_id);
                if (!vendor) continue;
                const customerEmail = booking.created_by_id && booking.created_by_id === booking.user_id ? emails.get(booking.created_by_id) : null;

                // Customer email
                if (customerEmail) {
                    const subject = daysUntilEvent === 1 
                        ? `🎉 Your Event with ${String(vendor.business_name || '').replace(/[\u0000-\u001f\u007f]/g, ' ')} is Tomorrow!`
                        : `📅 Event Reminder: ${daysUntilEvent} Days to Go`;

                    const tips = daysUntilEvent === 7 ? `
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">It's a good time to:</p>
                        <ul style="color: #334155; font-size: 14px; line-height: 1.8;">
                            <li>Confirm final details with the vendor</li>
                            <li>Review any special requests or requirements</li>
                            <li>Ensure payment arrangements are complete</li>
                        </ul>
                    ` : `
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
                            Your event is tomorrow! Make sure everything is ready and don't hesitate to contact the vendor if you have any last-minute questions.
                        </p>
                    `;

                    const content = `
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(booking.user_name)},</p>
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
                            Your event with <strong>${escapeHtml(vendor.business_name)}</strong> is coming up ${daysUntilEvent === 1 ? 'tomorrow' : `in ${daysUntilEvent} days`}!
                        </p>
                        ${infoCard([
                            ['Vendor', vendor.business_name],
                            ['Event Date', eventDate],
                            ['Guest Count', booking.guest_count],
                            ['Contact', vendor.contact_phone]
                        ])}
                        ${tips}
                        ${button('Message Vendor', `${SITE_URL}/Messages`)}
                        <p style="color: #64748B; font-size: 14px; margin-top: 24px;">We hope your event is amazing! 🎊</p>
                    `;

                    await base44.asServiceRole.integrations.Core.SendEmail({
                        to: customerEmail,
                        subject,
                        body: emailTemplate('Event Reminder', '#4F46E5', content)
                    });
                    remindersSent++;
                }

                // Vendor email
                const vendorEmail = vendor.user_id ? emails.get(vendor.user_id) : null;

                if (vendorEmail) {
                    const vendorContent = `
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">Hi ${escapeHtml(vendor.business_name)},</p>
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
                            You have an event ${daysUntilEvent === 1 ? 'tomorrow' : `in ${daysUntilEvent} days`}.
                        </p>
                        ${infoCard([
                            ['Customer', booking.user_name],
                            ['Email', customerEmail],
                            ['Event Date', eventDate],
                            ['Guest Count', booking.guest_count]
                        ])}
                        <p style="color: #334155; font-size: 15px; line-height: 1.6;">
                            Please ensure all preparations are on track for a successful event!
                        </p>
                        ${button('View Booking Details', `${SITE_URL}/Bookings`)}
                    `;

                    await base44.asServiceRole.integrations.Core.SendEmail({
                        to: vendorEmail,
                        subject: `📅 Event Reminder: ${String(booking.user_name || '').replace(/[\u0000-\u001f\u007f]/g, ' ')} - ${String(eventDate).replace(/[\u0000-\u001f\u007f]/g, ' ')}`,
                        body: emailTemplate('Upcoming Event Reminder', '#4F46E5', vendorContent)
                    });
                    remindersSent++;
                }
            }
        }

        return Response.json({ 
            success: true, 
            remindersSent,
            message: `Sent ${remindersSent} event reminder emails`
        });
    } catch (error) {
        console.error('Error sending booking reminders:', error);
        return Response.json({ error: error.message }, { status: 500 });
    }
}