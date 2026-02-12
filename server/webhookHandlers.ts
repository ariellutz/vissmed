import { getStripeSync } from './stripeClient';

export class WebhookHandlers {
  private static checkoutCompletedCallback: ((session: any) => Promise<void>) | null = null;

  static setCheckoutCompletedCallback(cb: (session: any) => Promise<void>) {
    this.checkoutCompletedCallback = cb;
  }

  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);

    try {
      const rawPayload = payload.toString('utf8');
      const event = JSON.parse(rawPayload);

      if ((event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') && WebhookHandlers.checkoutCompletedCallback) {
        await WebhookHandlers.checkoutCompletedCallback(event.data.object);
      }
    } catch (err) {
      console.error('Error in custom webhook handler:', err);
    }
  }
}
