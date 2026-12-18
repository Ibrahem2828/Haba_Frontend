# HR-SRS-C05 · Android staff finance

After applying backend migration 0010, use المالية for expenses, owner drawings, collections,
returns, aging, reports and manager settings. Use نقطة البيع with a cart to finance a sale or exchange.
All write requests require connectivity and use an operation UUID persisted in SecureStore.
After a timeout, reopen المالية to replay the same operation before making another sale.
Installments use monthly calendar dates, clamp to the last day and distribute remaining minor units first.
Alerts are visible in the debt list. No external SMS, push or payment processor.

T05-01/02/03: verify return and exchange windows, damage and repeat attempts.
T05-04/05: verify staff grant expiry, customer exposure, schedules, interrupted collection and replay.
T05-06/07: verify manager profit and staff denial. Run npm test and npm run check before release.
Device acceptance and server integration are pending.
