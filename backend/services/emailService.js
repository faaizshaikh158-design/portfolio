import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

export async function sendContactEmails({ name, email, message }) {
  const ownerEmail = process.env.OWNER_EMAIL?.trim();
  const senderEmail = email.trim();

  const ownerMail = transporter.sendMail({
    from: `"Portfolio Contact" <${process.env.EMAIL_USER}>`,
    to: ownerEmail,
    replyTo: email,
    subject: `New Portfolio Message from ${name}`,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; background: #021018; color: #ffffff; border-radius: 10px;">
        <h2 style="color: #7fd6e8;">New Portfolio Inquiry</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Message:</strong></p>
        <div style="background: #03202c; padding: 14px; border-left: 3px solid #7fd6e8; white-space: pre-wrap;">${message}</div>
      </div>
    `,
  });

  const emails = [ownerMail];

  if (senderEmail.toLowerCase() !== ownerEmail?.toLowerCase()) {
    emails.push(transporter.sendMail({
      from: `"Muhammad Faaiz" <${process.env.EMAIL_USER}>`,
      to: senderEmail,
      subject: `Thanks for reaching out, ${name}!`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background: #021018; color: #ffffff; border-radius: 10px;">
          <h2 style="color: #7fd6e8;">Hi ${name},</h2>
          <p>Thank you for contacting me through my portfolio! I have received your message and will get back to you soon.</p>
          <p style="color: #a8f0ff; font-size: 13px;"><strong>Your Message Copy:</strong><br/>${message}</p>
          <br/>
          <p>Best regards,<br/><strong>Muhammad Faaiz</strong></p>
        </div>
      `,
    }));
  }

  await Promise.all(emails);
}
