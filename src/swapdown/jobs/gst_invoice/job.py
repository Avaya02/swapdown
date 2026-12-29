"""The GST invoice job, assembled from the files in this folder."""

from swapdown.jobs.base import Job
from swapdown.jobs.gst_invoice.checker import check_extraction
from swapdown.jobs.gst_invoice.generator import generate_invoices
from swapdown.jobs.gst_invoice.layouts import LAYOUTS
from swapdown.jobs.gst_invoice.new_formats import NEW_FORMATS
from swapdown.jobs.gst_invoice.prompt import INSTRUCTIONS, REQUEST
from swapdown.jobs.gst_invoice.regex_baseline import extract_with_rules
from swapdown.jobs.gst_invoice.schema import Extraction, same_value

JOB = Job(
    answer_model=Extraction,
    instructions=INSTRUCTIONS,
    request=REQUEST,
    check=check_extraction,
    same_value=same_value,
    generate=generate_invoices,
    layouts=sorted(LAYOUTS | NEW_FORMATS),
    baseline=extract_with_rules,
)
