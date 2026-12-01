"use client";

import React from "react";
import { useNavigate } from "react-router-dom";
import { Shield, AlertTriangle, FileText, Lock, Globe, Phone, Mail, MapPin, Clock } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import TranslatedText from "../components/TranslatedText";

export default function DisclaimerPolicy() {
  const navigate = useNavigate();
  const { getLocalizedPath } = useLanguage();

  // Future functionality for Arabic version
  // const handleArabicClick = () => {
  //   navigate('/disclaimer-policy-arabic');
  // };

  return (
    <div className="bg-white min-h-screen">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-12 text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-lime-500 rounded-full p-4">
              <Shield className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            <TranslatedText>Disclaimer Policy</TranslatedText>
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Understanding our terms, limitations, and your rights when using TrendCosmetica.com
          </p>

          {/* Language Switch Button - Commented out until Arabic version is created */}
          {/* <div className="flex justify-center mt-6">
            <button
              onClick={handleArabicClick}
              className="bg-lime-500 hover:bg-lime-600 text-white font-medium py-2 px-6 rounded-lg transition-colors"
            >
              العربية Arabic
            </button>
          </div> */}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-6 py-12">

        {/* Introduction */}
        {/* <div className="bg-white rounded-lg p-1">
          <div className="flex flex-col md:flex-row md:items-start gap-4">
            <div className="flex justify-center md:justify-start">
              <FileText className="w-8 h-8 text-lime-500 mt-1 flex-shrink-0" />
            </div>
            <div className="text-center md:text-left">
              <h2 className="text-xl font-semibold text-gray-900 mb-3">Important Notice</h2>
              <p className="text-gray-700 leading-relaxed">
                This disclaimer policy outlines the terms and limitations of liability for TrendCosmetica.com, 
                operated by Trend Cosmetica. By using our website and services, you 
                acknowledge and agree to these terms.
              </p>
            </div>
          </div>
        </div> */}

        {/* Limitation of Liability */}
        <section className="bg-white rounded-lg  mt-5 p-1">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
            <div className="flex justify-center md:justify-start">
              <AlertTriangle className="w-8 h-8 text-lime-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center md:text-left"><TranslatedText>Limitation of Liability and Disclaimers</TranslatedText></h2>
          </div>

          <div className="space-y-4 text-gray-700">

            <p>
              <strong>TrendCosmetica.com,</strong>    operated by Trend Cosmetica, provides the website and its services on an “as is” and “as available” basis without any warranties, either express or implied. By accessing or using this website, you agree to bear the risks associated with its use.
              Although we strive to ensure the accuracy, reliability, and quality of the content and third-party materials available on the website, we do not guarantee that all information will be free from errors or inaccuracies. We disclaim all liability for any loss or damage that may result from the use or reliance on such information.

            </p>
            <div className="bg-lime-50 border-l-4 border-lime-500 p-4 rounded">
              <p className="font-medium text-gray-800">
                This disclaimer does not affect any warranties provided directly by product manufacturers, as stated in the respective product documentation.
              </p>
            </div>
            <p>
              To the maximum extent permitted under applicable law, TrendCosmetica.com and Trend Cosmetica will not be liable for any indirect, incidental, consequential, or special damages — including but not limited to loss of profits, data, goodwill, or other intangible losses — resulting from your use of the website, services, or any agreement related thereto.
            </p>
          </div>
        </section>

        {/* User Agreement */}
        <section className="bg-white rounded-lg mt-5 p-1">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
            <div className="flex justify-center md:justify-start">
              <FileText className="w-8 h-8 text-lime-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center md:text-left"><TranslatedText>User Agreement and Limitation of Liability</TranslatedText></h2>
          </div>

          <div className="space-y-4 text-gray-700">
            <p>
              Our liability to you, whether in contract, tort, or otherwise, shall be limited to the total value of the transaction or order in question. We do not warrant that the operation of the website will be uninterrupted or error-free, nor do we guarantee that defects will be corrected or that the site or servers are free of viruses or other harmful components.
              TrendCosmetica.com shall not be held responsible for any delays, interruptions, or data transmission errors resulting from your use of the site.

            </p>
            <p>
              TrendCosmetica.com shall not be held responsible for any delays,
              interruptions, or data transmission errors resulting from your use
              of the site.
            </p>
          </div>
        </section>

        {/* Site Security */}
        <section className="bg-white rounded-lg mt-5 p-1">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
            <div className="flex justify-center md:justify-start">
              <Lock className="w-8 h-8 text-lime-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center md:text-left"><TranslatedText>Site Security and Acceptable Use</TranslatedText></h2>
          </div>

          <div className="space-y-4 text-gray-700">
            <p><strong>Users are strictly prohibited from:</strong></p>
            <ul className="list-disc list-inside space-y-2 ml-4">
              <li>Accessing unauthorized data or systems</li>
              <li>Attempting to breach security or authentication measures</li>
              <li>Introducing malware, viruses, or malicious code</li>
              <li>Engaging in denial-of-service attacks, overloading, spamming, or crashing the site</li>
              <li>Sending unsolicited communications or advertisements</li>
              <li>Misrepresenting headers or falsifying IP packet information</li>
            </ul>
            <p>
              Violations of site security may lead to legal action. TrendCosmetica.com reserves the right to cooperate with law enforcement authorities in investigating and prosecuting any users involved in such activities.
              You must not attempt to interfere with the website’s normal operation or use any automated system (e.g., bots, crawlers, or scrapers) to access or interact with our services without prior written consent.

            </p>
            <p>
              You must not attempt to interfere with the website's normal
              operation or use any automated system (e.g., bots, crawlers, or
              scrapers) to access or interact with our services without prior
              written consent.
            </p>
          </div>
        </section>

        {/* Content Accuracy */}
        <section className="bg-white rounded-lg mt-5 p-1">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
            <div className="flex justify-center md:justify-start">
              <Globe className="w-8 h-8 text-lime-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center md:text-left"><TranslatedText>Content Accuracy and Updates</TranslatedText></h2>
          </div>

          <div className="space-y-4 text-gray-700">
            <p>
              While we endeavor to keep all information current and accurate, we cannot guarantee that all product descriptions, prices, images, or specifications are always error-free. Product colors, sizes, and packaging may vary slightly from what is displayed online.
              TrendCosmetica.com reserves the right to update, modify, or remove any content on the website at any time without notice.
              We also provide links to third-party websites for your convenience. These are not under our control, and we do not assume any responsibility for their content, accuracy, or policies. Inclusion of such links does not imply endorsement.

            </p>
            <p>
              TrendCosmetica.com reserves the right to update, modify, or remove any
              content on the website at any time without notice.
            </p>
            <p>
              We also provide links to third-party websites for your convenience.
              These are not under our control, and we do not assume any
              responsibility for their content, accuracy, or policies. Inclusion
              of such links does not imply endorsement.
            </p>
          </div>
        </section>

        {/* No Warranty */}
        <section className="bg-white rounded-lg mt-5 p-1">
          <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
            <div className="flex justify-center md:justify-start">
              <Shield className="w-8 h-8 text-lime-500" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 text-center md:text-left"><TranslatedText>No Warranty for Travel, Shipping, or Advisory Content</TranslatedText></h2>
          </div>

          <div className="text-gray-700">
            <p>
              Any travel or logistical information, including third-party shipping advice, is provided for convenience only and is subject to change. Users are responsible for verifying such information with relevant service providers or authorities.
            </p>
          </div>
        </section>

      </div>

      {/* Contact Information */}
      <section className="bg-gray-50 text-black p-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-semibold mb-2"><TranslatedText>Contact Information</TranslatedText></h2>
            <p className="text-black"><TranslatedText>Get in touch with our team for any questions or concerns</TranslatedText></p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="text-center">
              <div className="flex justify-center mb-2">
                <Phone className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Phone</TranslatedText></h3>
              <a href="tel:+971559740849" className="text-black">
                +971 559 740 849
              </a>
            </div>

            <div className="text-center">
              <div className="flex justify-center mb-2">
                <Mail className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Email</TranslatedText></h3>
              <a href="mailto:support@trendcosmetica.com" className="text-black">
                support@trendcosmetica.com
              </a>
            </div>

            <div className="text-center">
              <div className="flex justify-center mb-2">
                <Clock className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Hours</TranslatedText></h3>
              <p className="text-black"><TranslatedText>Daily 9:00 AM - 7:00 PM</TranslatedText></p>
            </div>

            <div className="text-center">
              <div className="flex justify-center mb-2">
                <MapPin className="w-5 h-5 text-lime-500" />
              </div>
              <h3 className="font-medium mb-1"><TranslatedText>Address</TranslatedText></h3>
              <p className="text-black"><TranslatedText>Al Yasmeen, Ajman, UAE</TranslatedText></p>
            </div>
          </div>

          <div className="text-center pt-4 border-t border-gray-700">
            <p className="text-black">
              <strong>TrendCosmetica.com</strong><br />
              <b><TranslatedText>Powered by Trend Cosmetica</TranslatedText></b>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
