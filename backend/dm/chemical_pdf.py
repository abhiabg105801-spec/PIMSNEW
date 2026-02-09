from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, Image
from reportlab.platypus import PageBreak
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from datetime import datetime
from io import BytesIO


def generate_chemical_stock_pdf(transactions, masters, filters, summary):
    """
    Generate professional PDF report for chemical stock transactions
    
    Args:
        transactions: List of transaction records
        masters: List of chemical master records
        filters: Dict containing filter parameters (from_date, to_date, chemical_id, txn_type)
        summary: Dict containing summary statistics
    
    Returns:
        BytesIO object containing PDF data
    """
    
    buffer = BytesIO()
    
    # Create PDF with landscape orientation for better table fit
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        rightMargin=30,
        leftMargin=30,
        topMargin=40,
        bottomMargin=30,
    )
    
    # Container for PDF elements
    elements = []
    
    # Styles
    styles = getSampleStyleSheet()
    
    # Custom styles
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=20,
        textColor=colors.HexColor('#EA580C'),
        spaceAfter=6,
        alignment=TA_CENTER,
        fontName='Helvetica-Bold'
    )
    
    subtitle_style = ParagraphStyle(
        'CustomSubtitle',
        parent=styles['Normal'],
        fontSize=11,
        textColor=colors.HexColor('#6B7280'),
        spaceAfter=20,
        alignment=TA_CENTER,
        fontName='Helvetica'
    )
    
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading2'],
        fontSize=13,
        textColor=colors.HexColor('#1F2937'),
        spaceAfter=12,
        spaceBefore=12,
        fontName='Helvetica-Bold',
        borderWidth=0,
        borderColor=colors.HexColor('#EA580C'),
        borderPadding=5,
        backColor=colors.HexColor('#FFF7ED'),
        leftIndent=10
    )
    
    # ==================== HEADER ====================
    
    # Company Header
    header_data = [
        [Paragraph('<b>JSL STAINLESS LIMITED</b>', 
                  ParagraphStyle('CompanyName', fontSize=16, textColor=colors.HexColor('#1F2937'), alignment=TA_CENTER, fontName='Helvetica-Bold'))],
        [Paragraph('Captive Power Plant - Jajpur, Odisha', 
                  ParagraphStyle('Location', fontSize=10, textColor=colors.HexColor('#6B7280'), alignment=TA_CENTER, fontName='Helvetica'))],
    ]
    
    header_table = Table(header_data, colWidths=[10.5*inch])
    header_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    
    elements.append(header_table)
    elements.append(Spacer(1, 0.1*inch))
    
    # Report Title
    elements.append(Paragraph("CHEMICAL STOCK TRANSACTION REPORT", title_style))
    
    # Report metadata
    report_date = datetime.now().strftime("%d-%b-%Y %I:%M %p")
    elements.append(Paragraph(f"Generated on: {report_date}", subtitle_style))
    elements.append(Spacer(1, 0.15*inch))
    
    # ==================== FILTER SUMMARY ====================
    
    filter_text = []
    filter_text.append(f"<b>Period:</b> {filters['from_date']} to {filters['to_date']}")
    
    if filters.get('chemical_name'):
        filter_text.append(f"<b>Chemical:</b> {filters['chemical_name']}")
    else:
        filter_text.append(f"<b>Chemical:</b> All Chemicals")
    
    if filters.get('txn_type'):
        type_label = "Stock IN" if filters['txn_type'] == 'IN' else "Stock OUT"
        filter_text.append(f"<b>Transaction Type:</b> {type_label}")
    else:
        filter_text.append(f"<b>Transaction Type:</b> All Types")
    
    filter_para = Paragraph(" | ".join(filter_text), 
                           ParagraphStyle('FilterInfo', fontSize=9, textColor=colors.HexColor('#374151'), 
                                        alignment=TA_CENTER, fontName='Helvetica'))
    elements.append(filter_para)
    elements.append(Spacer(1, 0.2*inch))
    
    # ==================== SUMMARY STATISTICS ====================
    
    elements.append(Paragraph("Summary Statistics", heading_style))
    elements.append(Spacer(1, 0.1*inch))
    
    summary_data = [
        ['Total Transactions', 'Total Quantity', 'Total IN Value', 'Total OUT Value', 'Net Value'],
        [
            str(summary.get('total_count', 0)),
            f"{summary.get('total_qty', 0):.2f}",
            f"₹{summary.get('total_in_value', 0):,.2f}",
            f"₹{summary.get('total_out_value', 0):,.2f}",
            f"₹{summary.get('net_value', 0):,.2f}"
        ]
    ]
    
    summary_table = Table(summary_data, colWidths=[2*inch, 2*inch, 2*inch, 2*inch, 2.5*inch])
    summary_table.setStyle(TableStyle([
        # Header row
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#EA580C')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 10),
        ('TOPPADDING', (0, 0), (-1, 0), 10),
        
        # Data row
        ('BACKGROUND', (0, 1), (-1, 1), colors.HexColor('#FFF7ED')),
        ('TEXTCOLOR', (0, 1), (-1, 1), colors.HexColor('#1F2937')),
        ('ALIGN', (0, 1), (-1, 1), 'CENTER'),
        ('FONTNAME', (0, 1), (-1, 1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 1), (-1, 1), 11),
        ('TOPPADDING', (0, 1), (-1, 1), 12),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 12),
        
        # Grid
        ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#E5E7EB')),
        ('BOX', (0, 0), (-1, -1), 2, colors.HexColor('#9CA3AF')),
    ]))
    
    elements.append(summary_table)
    elements.append(Spacer(1, 0.3*inch))
    
    # ==================== TRANSACTION TABLE ====================
    
    elements.append(Paragraph("Transaction Details", heading_style))
    elements.append(Spacer(1, 0.1*inch))
    
    if not transactions:
        elements.append(Paragraph("No transactions found for the selected filters.", 
                                 ParagraphStyle('NoData', fontSize=10, textColor=colors.HexColor('#6B7280'), 
                                              alignment=TA_CENTER, fontName='Helvetica-Oblique')))
    else:
        # Table headers
        table_data = [
            ['Date', 'Time', 'Chemical', 'Type', 'Quantity', 'Unit Cost\n(₹)', 'Net Cost\n(₹)', 'Details']
        ]
        
        # Add transaction rows
        for txn in transactions:
            # Get chemical name
            chem = next((m for m in masters if m['id'] == txn['chemical_id']), None)
            chem_name = chem['chemical_name'] if chem else 'N/A'
            
            # Format transaction type
            txn_type = txn['txn_type']
            type_symbol = "↑ IN" if txn_type == 'IN' else "↓ OUT"
            
            # Calculate net cost
            net_cost = float(txn['quantity']) * float(txn.get('unit_cost', 0))
            
            # Format details
            details = []
            if txn.get('feed_point'):
                details.append(f"Point: {txn['feed_point']}")
            if txn.get('reason'):
                details.append(f"{txn['reason']}")
            if txn.get('remarks'):
                details.append(f"{txn['remarks']}")
            details_text = '\n'.join(details) if details else '—'
            
            # Truncate long details
            if len(details_text) > 60:
                details_text = details_text[:57] + '...'
            
            table_data.append([
                txn['txn_date'],
                txn['txn_time'][:5] if txn.get('txn_time') else '—',
                chem_name,
                type_symbol,
                f"{float(txn['quantity']):.2f}",
                f"₹{float(txn.get('unit_cost', 0)):.2f}",
                f"₹{net_cost:,.2f}",
                details_text
            ])
        
        # Add totals row
        total_qty = sum(float(t['quantity']) for t in transactions)
        total_cost = sum(float(t['quantity']) * float(t.get('unit_cost', 0)) for t in transactions)
        
        table_data.append([
            '', '', '', 'TOTAL:', 
            f"{total_qty:.2f}", 
            '', 
            f"₹{total_cost:,.2f}",
            ''
        ])
        
        # Create table
        col_widths = [0.8*inch, 0.6*inch, 1.8*inch, 0.7*inch, 0.9*inch, 1*inch, 1.2*inch, 2.5*inch]
        txn_table = Table(table_data, colWidths=col_widths, repeatRows=1)
        
        # Table styling
        table_style = TableStyle([
            # Header row
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1F2937')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            
            # Data rows
            ('FONTNAME', (0, 1), (-1, -2), 'Helvetica'),
            ('FONTSIZE', (0, 1), (-1, -2), 8),
            ('ALIGN', (0, 1), (1, -2), 'CENTER'),  # Date, Time
            ('ALIGN', (3, 1), (3, -2), 'CENTER'),  # Type
            ('ALIGN', (4, 1), (6, -2), 'RIGHT'),   # Quantity, Costs
            ('VALIGN', (0, 1), (-1, -2), 'TOP'),
            ('TOPPADDING', (0, 1), (-1, -2), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -2), 6),
            ('LEFTPADDING', (0, 1), (-1, -2), 5),
            ('RIGHTPADDING', (0, 1), (-1, -2), 5),
            
            # Total row
            ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#FEF3C7')),
            ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, -1), (-1, -1), 9),
            ('ALIGN', (0, -1), (3, -1), 'RIGHT'),
            ('ALIGN', (4, -1), (-1, -1), 'RIGHT'),
            ('TOPPADDING', (0, -1), (-1, -1), 8),
            ('BOTTOMPADDING', (0, -1), (-1, -1), 8),
            
            # Alternating row colors
            ('ROWBACKGROUNDS', (0, 1), (-1, -2), [colors.white, colors.HexColor('#F9FAFB')]),
            
            # Grid
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#D1D5DB')),
            ('BOX', (0, 0), (-1, -1), 1.5, colors.HexColor('#6B7280')),
            
            # Special styling for transaction type
            ('TEXTCOLOR', (3, 1), (3, -2), colors.HexColor('#059669')),  # Default green
        ])
        
        # Add conditional coloring for IN/OUT
        for i, txn in enumerate(transactions, start=1):
            if txn['txn_type'] == 'OUT':
                table_style.add('TEXTCOLOR', (3, i), (3, i), colors.HexColor('#DC2626'))
        
        txn_table.setStyle(table_style)
        elements.append(txn_table)
    
    # ==================== FOOTER ====================
    
    elements.append(Spacer(1, 0.3*inch))
    
    footer_style = ParagraphStyle(
        'Footer',
        fontSize=8,
        textColor=colors.HexColor('#9CA3AF'),
        alignment=TA_CENTER,
        fontName='Helvetica-Oblique'
    )
    
    footer_text = f"Chemical Stock Management System | Page 1 | {report_date}"
    elements.append(Paragraph(footer_text, footer_style))
    
    # Build PDF
    doc.build(elements)
    
    # Get PDF data
    buffer.seek(0)
    return buffer


def generate_inventory_summary_pdf(masters):
    """
    Generate PDF report for current inventory summary
    """
    buffer = BytesIO()
    
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=30,
        leftMargin=30,
        topMargin=40,
        bottomMargin=30,
    )
    
    elements = []
    styles = getSampleStyleSheet()
    
    # Header
    elements.append(Paragraph("CHEMICAL INVENTORY SUMMARY", 
                             ParagraphStyle('Title', fontSize=18, alignment=TA_CENTER, 
                                          textColor=colors.HexColor('#EA580C'), fontName='Helvetica-Bold')))
    elements.append(Spacer(1, 0.2*inch))
    
    # Current inventory table
    table_data = [['Chemical Name', 'Available Stock', 'Min Stock', 'Avg Cost/Unit', 'Total Value', 'Status']]
    
    total_value = 0
    low_stock_count = 0
    
    for chem in masters:
        is_low = chem['available_qty'] < chem['minimum_stock']
        if is_low:
            low_stock_count += 1
        
        status = "⚠ LOW" if is_low else "✓ OK"
        value = chem['available_qty'] * chem['weighted_avg_cost']
        total_value += value
        
        table_data.append([
            chem['chemical_name'],
            f"{chem['available_qty']:.2f}",
            f"{chem['minimum_stock']:.2f}",
            f"₹{chem['weighted_avg_cost']:.2f}",
            f"₹{value:,.2f}",
            status
        ])
    
    # Add total row
    table_data.append(['TOTAL', '', '', '', f"₹{total_value:,.2f}", ''])
    
    inv_table = Table(table_data, colWidths=[2.5*inch, 1*inch, 1*inch, 1.2*inch, 1.3*inch, 0.8*inch])
    inv_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#EA580C')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 10),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('ALIGN', (1, 1), (-1, -1), 'RIGHT'),
        ('FONTNAME', (0, 1), (-1, -2), 'Helvetica'),
        ('FONTSIZE', (0, 1), (-1, -2), 9),
        ('ROWBACKGROUNDS', (0, 1), (-1, -2), [colors.white, colors.HexColor('#F9FAFB')]),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
        ('BACKGROUND', (0, -1), (-1, -1), colors.HexColor('#FEF3C7')),
        ('FONTNAME', (0, -1), (-1, -1), 'Helvetica-Bold'),
    ]))
    
    elements.append(inv_table)
    
    doc.build(elements)
    buffer.seek(0)
    return buffer