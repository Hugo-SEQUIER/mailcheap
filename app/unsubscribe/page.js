import { CircleAlert, Link2Off, MailCheck, MailX } from "lucide-react";
import StyleTheme from "@/components/StyleTheme";
import { Button } from "@/components/ui/button";
import { connectDb } from "@/lib/db";
import { findNewsletterAnywhere } from "@/lib/public-newsletters";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";
import Contact from "@/models/Contact";

// The URL carries the unsubscribe token: keep it out of search results and referrer headers.
export const metadata = {
	title: "Unsubscribe",
	robots: { index: false, follow: false },
	referrer: "no-referrer",
};

const SUBSCRIBED_STATUSES = ["active", "dormant"];

export default async function UnsubscribePage({ searchParams }) {
	const { token, status, step } = await searchParams;
	const validToken = typeof token === "string" ? token : null;
	const reference = verifyUnsubscribeToken(validToken);
	const subscription = reference ? await getSubscription(reference) : null;
	const view = getView({ reference, status, step, subscription });
	const { icon: Icon, title, description } = getCopy(view, subscription?.newsletterName);

	return (
		<main className="flex min-h-dvh items-center justify-center bg-background px-4 py-16">
			<StyleTheme theme={subscription?.theme} />
			<div className="w-full max-w-sm rounded-xl bg-card p-6 text-center shadow-border sm:p-8">
				<div className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
					<Icon className="size-5" aria-hidden="true" />
				</div>
				<h1 className="mt-4 text-lg font-theme-heading text-balance">{title}</h1>
				<p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">
					{description}
				</p>

				{view === "confirm" && (
					<form method="get" action="/unsubscribe" className="mt-6">
						<input type="hidden" name="token" value={validToken} />
						<input type="hidden" name="step" value="sure" />
						<Button type="submit" size="lg" className="w-full">
							Unsubscribe
						</Button>
					</form>
				)}

				{(view === "sure" || view === "error") && (
					<form method="post" action={`/api/unsubscribe?token=${validToken}`} className="mt-6">
						<input type="hidden" name="source" value="page" />
						<Button type="submit" size="lg" className="w-full">
							Yes, unsubscribe me
						</Button>
					</form>
				)}
			</div>
		</main>
	);
}

async function getSubscription({ contactId, newsletterId }) {
	try {
		await connectDb();
		const newsletter = await findNewsletterAnywhere({ _id: newsletterId });
		const contact =
			newsletter &&
			(await Contact.findOne({ accountId: newsletter.accountId, _id: contactId, newsletterId })
				.select({ status: 1 })
				.lean());
		return {
			newsletterName: newsletter?.name,
			theme: newsletter?.theme,
			isSubscribed: !contact || SUBSCRIBED_STATUSES.includes(contact.status),
		};
	} catch (error) {
		console.error("[unsubscribe] Could not load the subscription:", error.message);
		return { isSubscribed: true };
	}
}

function getView({ reference, status, step, subscription }) {
	if (!reference) return "invalid";
	if (status === "done" || status === "error") return status;
	if (subscription?.isSubscribed === false) return "done";
	return step === "sure" ? "sure" : "confirm";
}

function getCopy(view, newsletterName) {
	const name = newsletterName || "this newsletter";
	return {
		invalid: {
			icon: Link2Off,
			title: "This link doesn't work",
			description:
				"Open the unsubscribe link from the email again, or reply to the email to ask to be removed.",
		},
		confirm: {
			icon: MailX,
			title: `Unsubscribe from ${name}?`,
			description: "You'll stop receiving its emails.",
		},
		sure: {
			icon: CircleAlert,
			title: `Are you sure you want to unsubscribe from ${name}?`,
			description: "Confirm once more and you'll be removed from the list right away.",
		},
		error: {
			icon: CircleAlert,
			title: "Something went wrong",
			description: `You're still subscribed to ${name}. Try again in a minute.`,
		},
		done: {
			icon: MailCheck,
			title: "You're unsubscribed",
			description: `You won't receive emails from ${name} anymore.`,
		},
	}[view];
}
