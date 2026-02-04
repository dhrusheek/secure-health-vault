"""
Secure Health-Vault - Laboratory Report Generator
Generates a polished PDF report with project overview + viva questions.

Output: Secure_Health_Vault_Lab_Report_YYYYMMDD.pdf
"""

from datetime import datetime
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate,
    Table,
    TableStyle,
    Paragraph,
    Spacer,
    PageBreak,
    HRFlowable,
)

# ---------------------------
# Small utilities
# ---------------------------

def _kv_table(rows, col_widths=(2.0 * inch, 4.7 * inch)):
    """Key-value two-column table with consistent styling."""
    t = Table(rows, colWidths=list(col_widths))
    t.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#111827")),
                ("TEXTCOLOR", (1, 0), (1, -1), colors.HexColor("#374151")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("BACKGROUND", (0, 0), (-1, -1), colors.whitesmoke),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#E5E7EB")),
                ("INNERGRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#E5E7EB")),
            ]
        )
    )
    return t


def _shade_table(data, col_widths, header_bg=colors.HexColor("#667eea")):
    """General table with header shading and subtle grid."""
    t = Table(data, colWidths=col_widths)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), header_bg),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 10),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), 9.5),
                ("TEXTCOLOR", (0, 1), (-1, -1), colors.HexColor("#111827")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#E5E7EB")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#E5E7EB")),
            ]
        )
    )
    return t


# ---------------------------
# Header / Footer
# ---------------------------

def _header_footer(canvas, doc, title_text="Secure Health-Vault | Lab Report"):
    canvas.saveState()

    # Header line
    canvas.setStrokeColor(colors.HexColor("#E5E7EB"))
    canvas.setLineWidth(0.8)
    canvas.line(doc.leftMargin, A4[1] - 42, A4[0] - doc.rightMargin, A4[1] - 42)

    # Header text
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(colors.HexColor("#6B7280"))
    canvas.drawString(doc.leftMargin, A4[1] - 33, title_text)

    # Footer line
    canvas.setStrokeColor(colors.HexColor("#E5E7EB"))
    canvas.setLineWidth(0.8)
    canvas.line(doc.leftMargin, 42, A4[0] - doc.rightMargin, 42)

    # Footer text + page number
    canvas.setFont("Helvetica", 9)
    canvas.setFillColor(colors.HexColor("#6B7280"))
    canvas.drawString(doc.leftMargin, 28, f"Generated on {datetime.now().strftime('%d %b %Y')}")
    canvas.drawRightString(A4[0] - doc.rightMargin, 28, f"Page {doc.page}")

    canvas.restoreState()


# ---------------------------
# Report generator
# ---------------------------

class SecureHealthVaultReport:
    def __init__(self):
        self.filename = f"Secure_Health_Vault_Lab_Report_{datetime.now().strftime('%Y%m%d')}.pdf"
        self.doc = SimpleDocTemplate(
            self.filename,
            pagesize=A4,
            rightMargin=50,
            leftMargin=50,
            topMargin=60,     # leave space for header
            bottomMargin=60,  # leave space for footer
        )
        self.story = []
        self.styles = getSampleStyleSheet()
        self._create_custom_styles()

        # Known-from-context identity (no placeholders)
        self.student_name = "Dhrusheek Rishi Menon"
        self.roll_no = "CB.SC.U4CSE23716"
        self.department = "Computer Science and Engineering"
        self.course_code = "23CSE313"
        self.course_name = "FOUNDATIONS OF CYBER SECURITY"

    def _create_custom_styles(self):
        """Create custom paragraph styles"""
        # Title style
        self.styles.add(
            ParagraphStyle(
                name="CustomTitle",
                parent=self.styles["Title"],
                fontSize=24,
                textColor=colors.HexColor("#667eea"),
                spaceAfter=26,
                alignment=TA_CENTER,
                fontName="Helvetica-Bold",
            )
        )

        # Subtitle style
        self.styles.add(
            ParagraphStyle(
                name="CustomSubtitle",
                parent=self.styles["Heading1"],
                fontSize=14,
                textColor=colors.HexColor("#764ba2"),
                spaceAfter=10,
                spaceBefore=10,
                fontName="Helvetica-Bold",
                alignment=TA_CENTER,
            )
        )

        # Section heading
        self.styles.add(
            ParagraphStyle(
                name="SectionHeading",
                parent=self.styles["Heading2"],
                fontSize=14,
                textColor=colors.HexColor("#667eea"),
                spaceAfter=8,
                spaceBefore=14,
                fontName="Helvetica-Bold",
            )
        )

        # Body
        self.styles.add(
            ParagraphStyle(
                name="Body",
                parent=self.styles["Normal"],
                fontSize=10.5,
                leading=14.2,
                textColor=colors.HexColor("#111827"),
                alignment=TA_JUSTIFY,
            )
        )

        # Small muted
        self.styles.add(
            ParagraphStyle(
                name="Muted",
                parent=self.styles["Normal"],
                fontSize=9.5,
                leading=12.5,
                textColor=colors.HexColor("#6B7280"),
                alignment=TA_JUSTIFY,
            )
        )

        # Question style
        self.styles.add(
            ParagraphStyle(
                name="Question",
                parent=self.styles["Normal"],
                fontSize=11,
                textColor=colors.HexColor("#111827"),
                spaceAfter=6,
                fontName="Helvetica-Bold",
                leftIndent=14,
            )
        )

        # Answer style
        self.styles.add(
            ParagraphStyle(
                name="Answer",
                parent=self.styles["Normal"],
                fontSize=10.2,
                leading=13.8,
                textColor=colors.HexColor("#374151"),
                spaceAfter=12,
                alignment=TA_JUSTIFY,
                leftIndent=22,
                rightIndent=8,
            )
        )

        # Component / bullets
        self.styles.add(
            ParagraphStyle(
                name="Component",
                parent=self.styles["Normal"],
                fontSize=10.2,
                leading=13.5,
                textColor=colors.HexColor("#374151"),
                spaceAfter=4,
                leftIndent=16,
            )
        )

    # ---------------------------
    # Content blocks
    # ---------------------------

    def add_cover_page(self):
        """Add cover page"""
        self.story.append(Spacer(1, 1.2 * inch))

        title = Paragraph("AMRITA VISHWA VIDYAPEETHAM", self.styles["CustomTitle"])
        self.story.append(title)

        subtitle = Paragraph(
            "Amrita School of Computing<br/>Department of Computer Science and Engineering",
            self.styles["CustomSubtitle"],
        )
        self.story.append(subtitle)
        self.story.append(Spacer(1, 0.35 * inch))

        course = Paragraph(
            f"<b>{self.course_code} - {self.course_name}</b><br/>Laboratory Evaluation Report",
            ParagraphStyle(
                name="CourseBlock",
                parent=self.styles["Normal"],
                fontSize=12,
                textColor=colors.HexColor("#111827"),
                alignment=TA_CENTER,
                spaceAfter=18,
            ),
        )
        self.story.append(course)

        self.story.append(Spacer(1, 0.55 * inch))

        project_title = Paragraph(
            "🏥 SECURE HEALTH-VAULT<br/>Hospital Record Management System",
            ParagraphStyle(
                name="ProjectTitle",
                parent=self.styles["Title"],
                fontSize=20,
                textColor=colors.HexColor("#667eea"),
                alignment=TA_CENTER,
                fontName="Helvetica-Bold",
                spaceAfter=10,
            ),
        )
        self.story.append(project_title)

        subtitle_text = Paragraph(
            "NIST SP 800-63-2 Aligned Authentication<br/>with enterprise-grade cryptographic security controls",
            ParagraphStyle(
                name="Subtitle",
                parent=self.styles["Normal"],
                fontSize=11,
                textColor=colors.HexColor("#6B7280"),
                alignment=TA_CENTER,
                spaceAfter=22,
            ),
        )
        self.story.append(subtitle_text)

        self.story.append(Spacer(1, 0.75 * inch))

        # Student / submission details
        meta_rows = [
            ["Student Name", self.student_name],
            ["Roll Number", self.roll_no],
            ["Department", self.department],
            ["Submission Date", datetime.now().strftime("%B %d, %Y")],
        ]
        self.story.append(_kv_table(meta_rows))
        self.story.append(Spacer(1, 0.35 * inch))

        self.story.append(
            Paragraph(
                "This report documents the security design, implementation approach, and viva preparation Q&A for the Secure Health-Vault system.",
                self.styles["Muted"],
            )
        )

        self.story.append(PageBreak())

    def add_project_overview(self):
        self.story.append(Paragraph("1. Project Overview", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "Secure Health-Vault is a hospital record management system designed with a security-first mindset. "
                "It focuses on strong identity assurance, safe credential handling, role-based access control, and "
                "secure data-at-rest protections for sensitive medical records.",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 10))

        self.story.append(Paragraph("Objectives", self.styles["SectionHeading"]))
        objectives = [
            "Enforce authenticated access with robust session/token handling.",
            "Implement Role-Based Access Control (RBAC) for doctors, patients, and administrators.",
            "Protect sensitive records via encryption-at-rest and strict access policies.",
            "Maintain auditability through logs of critical actions (access, updates, deletions).",
            "Reduce common web security risks (weak auth, injection, insecure direct object references).",
        ]
        for o in objectives:
            self.story.append(Paragraph(f"• {o}", self.styles["Component"]))
        self.story.append(Spacer(1, 8))

        self.story.append(Paragraph("Assumed Roles", self.styles["SectionHeading"]))
        role_data = [
            ["Role", "Capabilities (high-level)"],
            ["Patient", "View own profile, appointments, prescriptions, and reports; request updates"],
            ["Doctor", "Create/update clinical notes for assigned patients; prescribe; view permitted records"],
            ["Admin", "User management, role assignment, access reviews, audit log visibility"],
        ]
        self.story.append(_shade_table(role_data, col_widths=[1.3 * inch, 5.4 * inch]))
        self.story.append(Spacer(1, 14))

    def add_system_architecture(self):
        self.story.append(Paragraph("2. System Architecture", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "The system is structured as a typical secure web application with clear separation of concerns: "
                "client UI, backend API, authentication module, data layer, and security services (hashing, encryption, logging).",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 8))

        arch_lines = [
            "<b>Client:</b> Web UI for patients/doctors/admins",
            "<b>API:</b> REST endpoints with validation + authorization middleware",
            "<b>Auth:</b> Registration, login, password hashing, token/session issuance",
            "<b>Data:</b> Relational database tables for users, records, appointments, prescriptions",
            "<b>Security services:</b> encryption-at-rest for medical data, audit logs, rate limiting",
        ]
        for line in arch_lines:
            self.story.append(Paragraph(f"• {line}", self.styles["Component"]))
        self.story.append(Spacer(1, 10))

        self.story.append(Paragraph("Data Flow Summary", self.styles["SectionHeading"]))
        flow = (
            "1) User authenticates → 2) server validates credentials and issues a session/token → "
            "3) client calls protected endpoints with token/session → 4) middleware enforces RBAC → "
            "5) sensitive fields are decrypted only when required and only for authorized roles → "
            "6) critical actions are logged for audit."
        )
        self.story.append(Paragraph(flow, self.styles["Body"]))
        self.story.append(Spacer(1, 14))

    def add_security_controls(self):
        self.story.append(Paragraph("3. Security Controls Implemented", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "Controls are chosen to mitigate practical threats: credential theft, broken access control, data leakage, "
                "and insecure storage. The list below captures what a viva expects you to justify clearly.",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 10))

        controls = [
            ("Password Hashing", "Passwords are stored only as salted, slow hashes (e.g., bcrypt/argon2). Never store plaintext."),
            ("RBAC Authorization", "Every protected route enforces role checks, and record access is scoped (e.g., patient owns record, doctor assigned)."),
            ("Input Validation", "Server-side validation for payload shape and size; reject unexpected fields; reduce injection surface."),
            ("Encryption at Rest", "Medical record payloads are encrypted before storing; keys are kept separate from the data store."),
            ("Audit Logging", "Record access, updates, and admin role changes are logged to support incident investigation."),
            ("Session/Token Hygiene", "Short-lived access tokens + refresh strategy, or secure sessions with HttpOnly cookies."),
            ("Rate Limiting", "Throttle login endpoints to reduce brute force and credential stuffing."),
        ]

        table = [["Control", "What it achieves"]]
        for c, d in controls:
            table.append([c, d])
        self.story.append(_shade_table(table, col_widths=[1.6 * inch, 5.1 * inch]))
        self.story.append(Spacer(1, 14))

        self.story.append(Paragraph("NIST SP 800-63-2 Alignment Notes", self.styles["SectionHeading"]))
        nist_notes = [
            "Identity proofing and authenticator strength are treated as separate concerns; for a lab system, focus is on authenticator handling and secure verification.",
            "Passwords should be verified securely and stored only as salted hashes; rate limiting and lockout policy reduce guessing attacks.",
            "Session management must prevent token leakage and replay; keep secrets out of URLs and logs.",
        ]
        for n in nist_notes:
            self.story.append(Paragraph(f"• {n}", self.styles["Component"]))
        self.story.append(Spacer(1, 14))

    def add_database_schema_summary(self):
        self.story.append(Paragraph("4. Database Schema Summary", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "Below is a compact schema-level view suitable for a cybersecurity lab viva. "
                "The emphasis is on relationships and security-relevant fields (role, ownership, audit).",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 10))

        schema = [
            ["Table", "Key Columns", "Security Notes"],
            ["users", "id, name, role, password_hash, created_at", "Unique constraints, hashed credentials, role source of truth"],
            ["patients", "id, user_id(FK), dob, contact", "PII minimization; strict ownership checks"],
            ["doctors", "id, user_id(FK), department, license_no", "Role-bound access; least privilege"],
            ["records", "id, patient_id(FK), encrypted_blob, created_by, created_at", "Encrypt at rest; access scoped by patient/doctor assignment"],
            ["appointments", "id, patient_id, doctor_id, slot, status", "Prevent IDOR; validate slot changes"],
            ["audit_logs", "id, actor_id, action, entity, entity_id, timestamp", "Immutable logging; protect from tampering"],
        ]
        self.story.append(_shade_table(schema, col_widths=[1.1 * inch, 2.7 * inch, 2.9 * inch]))
        self.story.append(Spacer(1, 14))

    def add_viva_questions(self):
        self.story.append(PageBreak())
        self.story.append(Paragraph("5. Viva Questions and Answers", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "These questions target typical evaluation points: authentication, authorization, cryptography, and web security failure modes.",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 10))

        qa = [
            (
                "What is the difference between authentication and authorization?",
                "Authentication verifies who a user is (identity verification). Authorization decides what that authenticated user is allowed to do (permissions/role checks). "
                "In Secure Health-Vault, login is authentication; RBAC checks on record endpoints are authorization.",
            ),
            (
                "Why do we hash passwords instead of encrypting them?",
                "Passwords are not meant to be recoverable. Hashing is one-way and, when combined with a per-user salt and a slow KDF (bcrypt/argon2), "
                "it resists offline cracking. Encryption is reversible, which creates a catastrophic failure mode if the key leaks.",
            ),
            (
                "What is salting, and why is it important?",
                "A salt is a random per-password value stored alongside the hash. It ensures identical passwords do not produce identical hashes, "
                "and it defeats rainbow table attacks by forcing attackers to crack each password independently.",
            ),
            (
                "What problem does RBAC solve in hospital record systems?",
                "RBAC enforces least privilege and reduces broken access control. A patient should never read someone else’s record; "
                "a doctor should only access records they are authorized to view; admins can manage users without reading clinical payloads by default.",
            ),
            (
                "What is IDOR and how do you prevent it?",
                "Insecure Direct Object Reference occurs when a user can access objects by guessing IDs (e.g., /records/123). "
                "Prevention: enforce ownership/assignment checks server-side for every request, never trust client-provided IDs, and audit access attempts.",
            ),
            (
                "How does encryption-at-rest help, and what does it not solve?",
                "Encryption-at-rest reduces impact if database storage is stolen or leaked. It does not prevent attacks where the application server is compromised, "
                "because the app may legitimately decrypt data. You still need access control, monitoring, and secure key management.",
            ),
            (
                "What are the key risks in session/token handling?",
                "Token leakage (stored in localStorage and exfiltrated by XSS), replay, long-lived tokens, and tokens in URLs/logs. "
                "Safer patterns include HttpOnly secure cookies for sessions and short-lived access tokens with refresh logic, plus rotation and revocation controls.",
            ),
            (
                "Explain rate limiting in the context of login.",
                "Rate limiting reduces brute force attempts by restricting repeated login requests from the same IP/user/device fingerprint. "
                "It pairs well with progressive delays and temporary lockouts to deter credential stuffing.",
            ),
            (
                "What is the difference between symmetric and asymmetric cryptography?",
                "Symmetric uses one shared key for encryption/decryption (fast; ideal for bulk data). "
                "Asymmetric uses a public/private key pair (useful for key exchange, signatures, and identity binding). "
                "A common pattern is asymmetric to exchange a symmetric session key.",
            ),
            (
                "What logs should exist in a secure health system?",
                "Authentication events (login success/failure), privilege changes (role updates), sensitive record reads/updates/deletes, and admin actions. "
                "Logs should avoid storing secrets and should be protected from tampering.",
            ),
        ]

        for i, (q, a) in enumerate(qa, start=1):
            self.story.append(Paragraph(f"Q{i}. {q}", self.styles["Question"]))
            self.story.append(Paragraph(a, self.styles["Answer"]))

    def add_conclusion(self):
        self.story.append(Paragraph("6. Conclusion", self.styles["SectionHeading"]))
        self.story.append(
            Paragraph(
                "Secure Health-Vault demonstrates a practical security baseline for a record management workflow: "
                "strong credential handling, consistent authorization, encrypted sensitive storage, and auditability. "
                "The design choices are defensible in a viva because each control maps to a concrete threat and mitigates it directly.",
                self.styles["Body"],
            )
        )
        self.story.append(Spacer(1, 12))
        self.story.append(
            Paragraph(
                "<b>Future hardening (if extended beyond lab scope):</b> MFA, device binding, security headers (CSP/HSTS), "
                "centralized key management, structured SIEM-ready logs, and periodic access reviews.",
                self.styles["Body"],
            )
        )

    # ---------------------------
    # Build
    # ---------------------------

    def build(self):
        self.add_cover_page()
        self.add_project_overview()
        self.add_system_architecture()
        self.add_security_controls()
        self.add_database_schema_summary()
        self.add_viva_questions()
        self.add_conclusion()

        self.doc.build(
            self.story,
            onFirstPage=_header_footer,
            onLaterPages=_header_footer,
        )
        return self.filename


if __name__ == "__main__":
    report = SecureHealthVaultReport()
    out = report.build()
    print(f"Generated: {out}")
