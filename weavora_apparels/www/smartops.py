import frappe

from weavora_apparels.smart_roles import get_user_role


no_cache = 1


def get_context(context):

    if frappe.session.user == "Guest":

        frappe.local.flags.redirect_location = (
            "/login?redirect-to=/smartops"
        )

        raise frappe.Redirect

    context.user_role = get_user_role()

    context.no_cache = 1

    context.csrf_token = frappe.sessions.get_csrf_token()

    context.current_user = frappe.session.user

    context.title = "Weavora Smart Operations"
